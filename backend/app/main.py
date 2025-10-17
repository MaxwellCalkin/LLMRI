"""FastAPI backend for the TransformerLens circuit visualizer MVP."""

from __future__ import annotations

import logging
import threading
from functools import lru_cache
from typing import Dict, List, Literal, Optional, Tuple

import torch
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, validator

try:
    from transformer_lens import HookedTransformer
except ImportError as exc:  # pragma: no cover - surfaced during API call
    raise RuntimeError(
        "transformer-lens must be installed in the backend environment."
    ) from exc


logger = logging.getLogger(__name__)


SUPPORTED_MODELS: Dict[str, Dict[str, int]] = {
    "gpt2-small": {"n_layers": 12, "n_heads": 12},
    "gpt2-medium": {"n_layers": 24, "n_heads": 16},
    "pythia-70m": {"n_layers": 6, "n_heads": 8},
}


def default_device() -> torch.device:
    """Pick the best available inference device."""
    if torch.cuda.is_available():
        return torch.device("cuda")
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():  # type: ignore[attr-defined]
        return torch.device("mps")
    return torch.device("cpu")


DEVICE = default_device()


class VisualizeRequest(BaseModel):
    model_name: str = Field(default="gpt2-small", description="Name of the model to load.")
    prompt: str = Field(..., min_length=1, description="Prompt to feed into the model.")
    max_new_tokens: int = Field(
        default=32,
        ge=0,
        le=128,
        description="Number of tokens to generate after the prompt.",
    )
    capture_attention: bool = Field(
        default=True,
        description="Whether to return per-head attention patterns.",
    )
    capture_mlp: bool = Field(
        default=True,
        description="Whether to return MLP activations.",
    )
    mlp_top_k: int = Field(
        default=10,
        ge=1,
        le=256,
        description="Top-k neuron activations to surface per token when capture_mlp=True.",
    )
    include_full_mlp: bool = Field(
        default=False,
        description="If true, include the full MLP activation vector per token.",
    )
    attention_top_k: Optional[int] = Field(
        default=10,
        ge=1,
        le=64,
        description=(
            "Optional top-k strongest attention targets to include for each head and token. "
            "If null, include the full attention pattern (may be large)."
        ),
    )
    temperature: float = Field(
        default=0.0,
        ge=0.0,
        le=2.0,
        description="Sampling temperature for text generation. Use 0 for greedy decoding.",
    )

    @validator("model_name")
    def validate_model_name(cls, value: str) -> str:
        if value not in SUPPORTED_MODELS:
            raise ValueError(f"Unsupported model '{value}'. Supported: {list(SUPPORTED_MODELS)}")
        return value


class TokenMetadata(BaseModel):
    position: int
    token_id: int
    token: str
    source: Literal["prompt", "generated"]


class TopNeuronActivations(BaseModel):
    layer_index: int
    token_position: int
    top_indices: List[int]
    top_values: List[float]


class LayerAttentionTopK(BaseModel):
    layer_index: int
    head_index: int
    token_position: int
    target_positions: List[int]
    weights: List[float]


class AttentionTarget(BaseModel):
    target_position: int
    weight: float


class HeadAttentionContribution(BaseModel):
    head_index: int
    token_contributions: List["TokenAttentionContribution"]


class TokenAttentionContribution(BaseModel):
    token_position: int
    targets: List[AttentionTarget]


HeadAttentionContribution.model_rebuild()


class LayerAttentionContribution(BaseModel):
    layer_index: int
    heads: List[HeadAttentionContribution]


class TokenPredictionTopK(BaseModel):
    token_position: int
    top_indices: List[int]
    top_values: List[float]


class VisualizeResponse(BaseModel):
    model_name: str
    prompt: str
    generated_text: str
    tokens: List[TokenMetadata]
    token_top_predictions: List[TokenPredictionTopK]
    attention_patterns: Optional[List[List[List[List[float]]]]] = None
    attention_top_contributions: Optional[List[LayerAttentionTopK]] = None
    attention_top_contributions_by_layer: Optional[List[LayerAttentionContribution]] = None
    mlp_top_activations: Optional[List[TopNeuronActivations]] = None
    mlp_full_activations: Optional[List[List[List[float]]]] = None


class _ModelCache:
    """Thread-safe lazy loader for HookedTransformer models."""

    _lock = threading.Lock()
    _models: Dict[str, HookedTransformer] = {}

    @classmethod
    def get(cls, model_name: str) -> HookedTransformer:
        with cls._lock:
            if model_name in cls._models:
                return cls._models[model_name]
            logger.info("Loading model '%s' onto %s", model_name, DEVICE)
            model = HookedTransformer.from_pretrained(
                model_name,
                device=DEVICE,
                fold_ln=True,
                center_writing_weights=True,
                dtype=torch.float32,
            )
            model.eval()
            cls._models[model_name] = model
            return model


def _topk_from_tensor(
    tensor: torch.Tensor, k: int
) -> Tuple[torch.Tensor, torch.Tensor]:
    """Return top-k activations and indices along last dimension."""
    if k >= tensor.size(-1):
        k = tensor.size(-1)
    values, indices = torch.topk(tensor, k=k, dim=-1)
    return values, indices


def _attention_topk(
    attn_pattern: torch.Tensor, top_k: int
) -> List[LayerAttentionTopK]:
    """Extract top-k attention weights per token and head."""
    batch, n_heads, seq_len, _ = attn_pattern.shape
    assert batch == 1, "Only batch size 1 is supported."
    entries: List[LayerAttentionTopK] = []
    for head in range(n_heads):
        head_pattern = attn_pattern[0, head]  # [seq, seq]
        values, indices = torch.topk(head_pattern, k=min(top_k, seq_len), dim=-1)
        for pos in range(seq_len):
            entries.append(
                LayerAttentionTopK(
                    layer_index=-1,  # placeholder; caller rewrites
                    head_index=head,
                    token_position=pos,
                    target_positions=indices[pos].tolist(),
                    weights=values[pos].tolist(),
                )
            )
    return entries


@lru_cache(maxsize=8)
def get_tokenizer_eos(model_name: str) -> str:
    """Expose EOS token string for clients."""
    model = _ModelCache.get(model_name)
    return model.tokenizer.eos_token or ""


app = FastAPI(
    title="TransformerLens Visualizer API",
    description="API surface for extracting transformer activations.",
    version="0.1.0",
)

# Enable CORS for local development by default.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/healthz")
def healthcheck() -> Dict[str, str]:
    """Simple healthcheck endpoint."""
    return {"status": "ok"}


@app.get("/models")
def available_models() -> Dict[str, Dict[str, int]]:
    """Expose the list of supported models."""
    return SUPPORTED_MODELS


@app.post("/visualize", response_model=VisualizeResponse)
def visualize(request: VisualizeRequest) -> VisualizeResponse:
    """Run the requested model, capture activations, and serialize them."""
    model = _ModelCache.get(request.model_name)

    generation_kwargs = dict(
        max_new_tokens=request.max_new_tokens,
        temperature=(1e-6 if request.temperature == 0.0 else request.temperature),
        return_type="tokens",
    )

    with torch.no_grad():
        generated_tokens = model.generate(request.prompt, **generation_kwargs)

        if generated_tokens.ndim != 2 or generated_tokens.size(0) != 1:
            raise HTTPException(status_code=500, detail="Unexpected token shape from generation.")

        token_tensor = generated_tokens.squeeze(0)  # [seq]
        prompt_token_tensor = model.to_tokens(request.prompt).squeeze(0)
        prompt_token_count = prompt_token_tensor.size(-1)

        full_tokens_batch = generated_tokens  # keep batch dimension for cache
        logits, cache = model.run_with_cache(
            full_tokens_batch,
            remove_batch_dim=False,
            names_filter=lambda name: (
                name.endswith("attn.hook_pattern") or name.endswith("mlp.hook_post")
            ),
        )

        logits_tensor = logits[0]
        logits_top_predictions: List[TokenPredictionTopK] = []
        logit_values, logit_indices = _topk_from_tensor(logits_tensor, k=10)
        for token_position in range(logits_tensor.size(0)):
            logits_top_predictions.append(
                TokenPredictionTopK(
                    token_position=token_position,
                    top_indices=logit_indices[token_position].detach().cpu().tolist(),
                    top_values=logit_values[token_position].detach().cpu().tolist(),
                )
            )

        str_tokens = model.to_str_tokens(full_tokens_batch[0])
        token_ids = token_tensor.detach().cpu().tolist()

        tokens: List[TokenMetadata] = []
        for idx, (token_str, token_id) in enumerate(zip(str_tokens, token_ids)):
            source: Literal["prompt", "generated"] = (
                "prompt" if idx < prompt_token_count else "generated"
            )
            tokens.append(
                TokenMetadata(
                    position=idx,
                    token_id=int(token_id),
                    token=token_str,
                    source=source,
                )
            )

        attention_patterns: Optional[List[List[List[List[float]]]]] = None
        attention_top_contribs: Optional[List[LayerAttentionTopK]] = None
        attention_top_contribs_layered: Optional[List[LayerAttentionContribution]] = None

        if request.capture_attention:
            patterns: List[List[List[List[float]]]] = []
            top_entries: List[LayerAttentionTopK] = []
            layered_entries: List[LayerAttentionContribution] = []
            for layer in range(model.cfg.n_layers):
                key = f"blocks.{layer}.attn.hook_pattern"
                if key not in cache:
                    continue
                layer_pattern = cache[key]  # [1, heads, seq, seq]
                if layer_pattern.shape[0] != 1:
                    raise HTTPException(
                        status_code=500, detail="Batch size other than 1 is unsupported."
                    )
                if request.attention_top_k is None:
                    patterns.append(layer_pattern[0].detach().cpu().tolist())
                if request.attention_top_k is not None:
                    top_k_entries = _attention_topk(layer_pattern, request.attention_top_k)
                    head_map: Dict[int, List[TokenAttentionContribution]] = {}
                    for entry in top_k_entries:
                        entry.layer_index = layer
                        top_entries.append(entry)
                        head_map.setdefault(entry.head_index, []).append(
                            TokenAttentionContribution(
                                token_position=entry.token_position,
                                targets=[
                                    AttentionTarget(target_position=pos, weight=weight)
                                    for pos, weight in zip(entry.target_positions, entry.weights)
                                ],
                            )
                        )
                    layered_entries.append(
                        LayerAttentionContribution(
                            layer_index=layer,
                            heads=[
                                HeadAttentionContribution(
                                    head_index=head_idx,
                                    token_contributions=sorted(
                                        contributions, key=lambda item: item.token_position
                                    ),
                                )
                                for head_idx, contributions in sorted(head_map.items())
                            ],
                        )
                    )
            attention_patterns = patterns if request.attention_top_k is None else None
            attention_top_contribs = top_entries if top_entries else None
            attention_top_contribs_layered = (
                layered_entries if layered_entries else None
            )

        mlp_top_activations: Optional[List[TopNeuronActivations]] = None
        mlp_full: Optional[List[List[List[float]]]] = None

        if request.capture_mlp:
            top_entries: List[TopNeuronActivations] = []
            full_entries: List[List[List[float]]] = []
            for layer in range(model.cfg.n_layers):
                key = f"blocks.{layer}.mlp.hook_post"
                if key not in cache:
                    continue
                layer_activations = cache[key]  # [1, seq, d_model]
                seq_activations = layer_activations[0]

                if request.include_full_mlp:
                    full_entries.append(seq_activations.detach().cpu().tolist())

                values, indices = _topk_from_tensor(seq_activations, request.mlp_top_k)
                for token_position in range(seq_activations.size(0)):
                    top_entries.append(
                        TopNeuronActivations(
                            layer_index=layer,
                            token_position=token_position,
                            top_indices=indices[token_position].detach().cpu().tolist(),
                            top_values=values[token_position].detach().cpu().tolist(),
                        )
                    )
            mlp_top_activations = top_entries if top_entries else None
            mlp_full = full_entries if full_entries else None

        generated_text_raw = model.to_string(full_tokens_batch)
        if isinstance(generated_text_raw, list):
            # to_string returns a list when decoding batched tokens; unwrap the single item
            generated_text = generated_text_raw[0] if generated_text_raw else ""
        else:
            generated_text = generated_text_raw

    return VisualizeResponse(
        model_name=request.model_name,
        prompt=request.prompt,
        generated_text=generated_text,
        tokens=tokens,
        token_top_predictions=logits_top_predictions,
        attention_patterns=attention_patterns,
        attention_top_contributions=attention_top_contribs,
        attention_top_contributions_by_layer=attention_top_contribs_layered,
        mlp_top_activations=mlp_top_activations,
        mlp_full_activations=mlp_full,
    )


__all__ = [
    "app",
    "VisualizeRequest",
    "VisualizeResponse",
    "TokenMetadata",
]

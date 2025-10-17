# TransformerLens Visualizer Backend

This FastAPI service provides the `/visualize` endpoint described in the project plan. It loads TransformerLens-compatible language models, runs a prompt plus generated continuation, and returns structured activation data for downstream visualization.

## Quickstart

1. Create and activate a virtual environment (optional but recommended).
2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Run the API:

   ```bash
   uvicorn app.main:app --reload
   ```

The service will start on `http://127.0.0.1:8000`. The auto-generated docs are available at `/docs`.

## `/visualize` request payload

```json
{
  "model_name": "gpt2-small",
  "prompt": "Explain how attention works in transformers.",
  "max_new_tokens": 32,
  "capture_attention": true,
  "capture_mlp": true,
  "mlp_top_k": 10,
  "include_full_mlp": false,
  "attention_top_k": 10,
  "temperature": 0.0
}
```

All fields are optional except `prompt`. Leaving `attention_top_k` as `null` will return the entire attention matrix per head, which can be very large.

## Response overview

The response includes:

- Token metadata (prompt vs generated positions).
- Top-10 vocabulary logits per token.
- Optional per-layer attention patterns or top-k attention targets.
- Optional top-k MLP activations per token (and full vectors when requested).
- Layer-structured attention summaries (`attention_top_contributions_by_layer`) for interactive circuit tracing.

This data feeds the interactive frontend visualizations described in the project plan.

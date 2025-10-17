# TransformerLens Circuit Visualizer – Frontend

This React + Vite application renders the "MRI" interface for the TransformerLens circuit explorer. It integrates with the FastAPI backend located in ../backend to fetch token-level activations and attention data.

## Prerequisites

- Node.js 20.19+ (or 22.12+) as recommended by Vite.
- The backend API running locally on http://127.0.0.1:8000 (adjustable via VITE_API_BASE_URL).

## Getting Started

1. Install dependencies:

   `ash
   npm install
   `

2. Copy the environment template and adjust if necessary:

   `ash
   cp .env.example .env
   # Set VITE_API_BASE_URL if the backend runs elsewhere
   `

3. Run the development server:

   `ash
   npm run dev
   `

   The app will be available at http://localhost:5173.

## Building for Production

`ash
npm run build
npm run preview  # optional local preview of the production build
`

The build output in dist/ can be served by any static host. Ensure VITE_API_BASE_URL points to the deployed backend before building.

## Key Features

- Token × layer activation heatmap with D3-powered sparkmaps for top neurons.
- Interactive circuit tracing: select any cell to highlight contributing tokens and visualize attention strengths.
- Dedicated inspector panel with neuron activations, attention contributors, and top token predictions.
- JSON response inspector for debugging the backend payload.
- Loading and error states with retry controls for a smoother UX.

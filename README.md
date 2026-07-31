# Frontend Technical Documentation

## Tech Stack

The application is built using a modern, type-safe desktop stack:

- **Desktop Framework:** [Tauri](https://tauri.app/)
- **Frontend Library:** [React 18](https://reactjs.org/)
- **Language:** [TypeScript](https://www.typescriptlang.org/)
- **Build Tool:** [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Icons:** [Lucide React](https://lucide.dev/)

## Getting Started

Follow these steps to set up and run the frontend development environment:

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   To run the full desktop application with hot-reloading:
   ```bash
   npm run tauri dev
   ```

4. **Build for production:**
   To verify the TypeScript compilation and build the frontend assets:
   ```bash
   npm run build
   ```

## Project File Structure

Below is the comprehensive file structure for the project, focusing primarily on the modular React frontend architecture:

```text
billing-connector/
├── package.json             # Root workspace configuration
├── src-tauri/               # Rust backend logic and Tauri configuration
└── frontend/                # React frontend workspace
    ├── package.json         # Frontend dependencies
    ├── vite.config.ts       # Vite & Tailwind configuration
    ├── index.html           # Main HTML entry point
    └── src/                 # Application source code
        ├── App.tsx          # Main application layout and routing logic
        ├── index.css        # Global CSS and Tailwind v4 theme variables
        ├── main.tsx         # React DOM entry point
        ├── components/
        │   ├── billing/     # Point of Sale billing logic
        │   │   └── BillingPage.tsx
        │   ├── orders/      # Order management and preview logic
        │   │   ├── OrdersPage.tsx
        │   │   ├── InvoicePreview.tsx
        │   │   └── PrintSheetA4.tsx
        │   ├── backup/      # Data export/import utility pages
        │   │   └── BackupPage.tsx
        │   ├── layout/      # Core layout wrappers
        │   │   ├── AppShell.tsx
        │   │   └── Sidebar.tsx
        │   └── ui/          # Reusable, headless UI component library
        │       ├── Button.tsx
        │       ├── Card.tsx
        │       ├── Drawer.tsx
        │       ├── EmptyState.tsx
        │       ├── Input.tsx
        │       ├── LoadingSkeleton.tsx
        │       ├── SearchAutocomplete.tsx
        │       ├── Select.tsx
        │       └── Table.tsx
        ├── lib/             # Utility functions and API wrappers
        │   ├── tauri-api.ts # Tauri IPC communication layer
        │   └── utils.ts     # General helper functions (e.g., class merging)
        └── types/           # Global TypeScript interfaces
            └── bill.ts
```

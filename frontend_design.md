# Lilviaa Software — Frontend Design System

This document outlines the playful minimalist design system for the **Lilviaa** web application. It relies on a cream base, brown ink for text, and pastel accents to create a warm and inviting user experience.

## 🎨 Typography

The application uses a combination of a Serif display font for headings and a clean Sans-serif font for body text.

- **Display Font (Headings `h1` - `h4`):** `"Fraunces"`, `ui-serif`, `Georgia`, `serif`
  - *Characteristics:* Elegant, slightly playful, weighted at 600 (Semi-bold) with a tight letter spacing (`-0.01em`).
- **Sans Font (Body text):** `"Nunito"`, `ui-sans-serif`, `system-ui`, `sans-serif`
  - *Characteristics:* Clean, rounded, highly readable, standard weight.

---

## 🖌️ Color Palette (Core Brand)

The colors are defined using `oklch` for smooth, modern color interpolation. 

| Color Name | OKLCH Value | Description |
| :--- | :--- | :--- |
| **Cream** | `oklch(0.982 0.014 85)` | The primary light background color. |
| **Sand** | `oklch(0.945 0.028 80)` | Slightly darker than Cream, used for muted elements and secondary backgrounds. |
| **Cocoa** | `oklch(0.32 0.055 55)` | Deep brown ink, used for primary foreground text. |
| **Blush** | `oklch(0.83 0.09 15)` | Soft pink/red pastel accent. |
| **Mint** | `oklch(0.83 0.08 175)` | Soft green pastel accent. |
| **Butter** | `oklch(0.9 0.13 90)` | Soft yellow pastel accent. |
| **Lilac** | `oklch(0.78 0.09 305)` | Soft purple pastel accent. |

---

## 🌓 Semantic Theme Variables

### Light Mode
- **Background:** Cream
- **Foreground Text:** Cocoa
- **Primary Action:** Warm Coral-Blush (`oklch(0.68 0.16 15)`) with White text
- **Secondary Action:** Mint with Cocoa text
- **Accent Elements:** Butter with Cocoa text
- **Muted Elements:** Sand with faded brown text (`oklch(0.5 0.04 55)`)
- **Destructive/Error:** Red (`oklch(0.6 0.22 25)`)
- **Borders & Inputs:** Light grayish-sand (`oklch(0.9 0.02 70)`)
- **Focus Rings:** Warm Coral-Blush

### Dark Mode
- **Background:** Deep muted brown/gray (`oklch(0.22 0.03 55)`)
- **Foreground Text:** Off-white (`oklch(0.97 0.01 85)`)
- **Cards/Popovers:** Elevated dark tone (`oklch(0.28 0.03 55)`)
- **Primary Action:** Darker Coral-Blush (`oklch(0.78 0.14 15)`)
- **Secondary Action:** Dark Mint (`oklch(0.35 0.04 175)`)
- **Borders:** Extremely subtle (`oklch(1 0 0 / 10%)`)

---

## ✨ Signature Effects & Utilities

The system comes with built-in Tailwind utilities tailored for the playful brand.

### Gradients
- **`bg-hero`**: A beautiful, complex radial gradient combining `Blush`, `Butter`, and `Mint` fading into a `Cream` base. It gives the hero section a soft, multi-colored, glowing pastel effect.

### Shadows
- **`shadow-cute`**: A soft, colored drop shadow using a transparent version of `Cocoa`.
- **`shadow-pop`**: A stronger, primary-colored shadow for elevated elements, giving them a "popping" 3D feel.

### Animations
- **`animate-wiggle`**: A subtle rotation (`-2deg` to `2deg`) over 1.2s to draw attention playfully.
- **`animate-float-slow`**: A floating vertical movement (`-8px`) over 4s to give elements an organic, floating feel.

---

## 📏 Layout & Sizing
- **Border Radius:** The base border radius is soft and large: `1rem` (`16px`). Various sizes scale from this base (`--radius-sm` up to `--radius-4xl`), ensuring all cards and buttons have a friendly, rounded appearance.

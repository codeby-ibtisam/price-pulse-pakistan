---
name: Precision Analytics
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#45464d'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#76777d'
  outline-variant: '#c6c6cd'
  surface-tint: '#565e74'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#131b2e'
  on-primary-container: '#7c839b'
  inverse-primary: '#bec6e0'
  secondary: '#006a61'
  on-secondary: '#ffffff'
  secondary-container: '#86f2e4'
  on-secondary-container: '#006f66'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#0b1c30'
  on-tertiary-container: '#75859d'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae2fd'
  primary-fixed-dim: '#bec6e0'
  on-primary-fixed: '#131b2e'
  on-primary-fixed-variant: '#3f465c'
  secondary-fixed: '#89f5e7'
  secondary-fixed-dim: '#6bd8cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#005049'
  tertiary-fixed: '#d3e4fe'
  tertiary-fixed-dim: '#b7c8e1'
  on-tertiary-fixed: '#0b1c30'
  on-tertiary-fixed-variant: '#38485d'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-lg:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Geist
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Geist
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.05em
  data-mono:
    fontFamily: Geist Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  container-max: 1440px
  gutter: 1.5rem
  margin-mobile: 1rem
  margin-desktop: 2rem
  stack-xs: 0.25rem
  stack-sm: 0.5rem
  stack-md: 1rem
  stack-lg: 2rem
---

## Brand & Style

The design system is engineered for high-density economic data visualization, specifically catering to the Sensitive Price Indicator (SPI) metrics. The aesthetic direction is a synthesis of **Bloomberg’s information density** and **Apple’s spatial elegance**. It prioritizes precision, authority, and clarity.

The style is **Minimalist-Modern**, utilizing generous white space to allow complex data sets to breathe while maintaining a professional, institutional feel. The UI avoids unnecessary ornamentation, relying on structural grid alignment and subtle typographic hierarchy to guide the user through volatile price indices and inflationary trends. It is designed to evoke a sense of calm reliability in the face of complex economic shifts.

## Colors

The palette is rooted in a professional "Slate and Teal" spectrum. The **Primary** color (Slate 950) is used for high-level navigation and core structural text to ground the interface. The **Secondary** color (Teal) serves as a functional accent for positive trends, primary actions, and focused data points. 

For data visualization:
- **Primary Accent (Teal):** Used for growth, stability, or target metrics.
- **Supportive Neutrals:** A range of cool grays (Slate 50–400) defines the card boundaries and background layers.
- **Alert States:** Use a muted crimson for price spikes and a soft amber for cautionary volatility, ensuring these do not overpower the neutral base.

The design system supports both light and dark modes, with the light mode emphasizing a clean "paper" feel and the dark mode shifting to a "deep terminal" aesthetic using Slate 950 as the surface base.

## Typography

This design system utilizes **Geist** for its systematic, technical, and developer-friendly character. It bridges the gap between a classic sans-serif and a functional mono font, making it ideal for the SPI dashboard’s reliance on numerical data.

- **Headlines:** Set with tighter letter-spacing and semi-bold weights for an authoritative, "news-ticker" feel.
- **Body:** Optimized for legibility at 14px, ensuring that even dense paragraphs of economic analysis remain scannable.
- **Labels:** Small caps or uppercase labels are used for axis titles and metadata to distinguish them from actionable data.
- **Numerical Data:** Where tabular alignment is critical, Geist's tabular figures or the Geist Mono variant should be used to ensure price columns line up perfectly.

## Layout & Spacing

The layout follows a **12-column fluid grid** contained within a maximum width of 1440px to maintain the "Apple-esque" composure on ultra-wide monitors. 

- **Sidebar:** A fixed 240px or 280px navigation rail on desktop.
- **Grid Content:** Components are housed in cards that span 3, 4, 6, or 12 columns depending on data complexity.
- **Rhythm:** A base-8 unit system drives all spacing. Elements within a card use `stack-sm` (8px) for related items, while cards themselves are separated by `gutter` (24px) to provide the "breathable" quality requested.
- **Responsive Behavior:** On tablet, the grid shifts to 6 columns. On mobile, it collapses to a single column with horizontal scrolling for large data tables.

## Elevation & Depth

To maintain a minimalist and professional look, the design system avoids heavy shadows. Instead, it utilizes **Tonal Layers** and **Low-Contrast Outlines**:

- **Surface Base:** The main background uses the `neutral-color` (#F8FAFC) to create a soft, non-reflective workspace.
- **Cards:** Dashboard cards use a pure white background with a subtle 1px border (#E2E8F0). 
- **Active States:** Only the most critical elevated elements (modals, dropdowns) use a very diffused, low-opacity shadow (0px 4px 20px rgba(0,0,0,0.05)) to suggest they are floating above the grid.
- **Depth:** Depth is primarily communicated through color-blocking (e.g., a slightly darker sidebar) rather than Z-index layering.

## Shapes

The shape language is **Soft and Precise**. A 4px (`0.25rem`) base radius is applied to most UI components to strike a balance between the sharp, rigid nature of financial terminals and the consumer-friendly softness of modern app design.

- **Cards & Containers:** Use `rounded-lg` (8px) to soften the dashboard's overall appearance.
- **Inputs & Buttons:** Use the base `rounded` (4px) to maintain a sense of functional precision.
- **Data Points:** In charts, markers should be minimal—either sharp points or very small circles—to emphasize the accuracy of the SPI data.

## Components

The components in the design system are inspired by the **shadcn/ui** philosophy: unstyled-but-polished, accessible, and functional.

- **Buttons:** Primary buttons use the `primary_color` (Slate 950) with white text. Secondary buttons use a ghost style (border only) to remain unobtrusive.
- **Data Cards:** These are the heart of the dashboard. They include a "Headline Metric," a "Sparkline" (using Recharts), and a "Contextual Label" (e.g., "% change from last week").
- **Tables:** High-density with zero cell padding on the left/right edges to maximize space. Rows use a subtle hover state (#F1F5F9).
- **Inputs:** Search and filter bars use a subtle inset shadow or a light gray fill (#F1F5F9) to distinguish them from the card surfaces.
- **Charts:** Recharts implementation should use `secondary_color_hex` for the primary data line, with a `2px` stroke width and no fill (unless it's an AreaChart with a very low-opacity gradient).
- **Chips:** Used for "Commodity Categories" (e.g., Food, Energy). Use a light Slate fill with medium-weight Geist text.
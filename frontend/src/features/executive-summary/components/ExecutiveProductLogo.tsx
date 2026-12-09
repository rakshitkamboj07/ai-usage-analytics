
import copilotLogo from "../../../assets/products/microsoft-copilot.svg";

import teamsLogo from "../../../assets/products/microsoft-teams.svg";

import type {
  ExecutiveProduct,
} from "../executive.types";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutiveProductLogoProps {
  readonly product: ExecutiveProduct;
  readonly size?: number;
  readonly decorative?: boolean;
  readonly className?: string;
}

/* =========================================
   SECTION 02 - Product Configuration
   ========================================= */

const PRODUCT_LOGOS = {
  paid_copilot: {
    src: copilotLogo,
    label: "Microsoft 365 Copilot",
  },

  teams_premium: {
    src: teamsLogo,
    label: "Microsoft Teams Premium",
  },
} as const;

/* =========================================
   SECTION 03 - Reusable Product Logo
   ========================================= */

export default function ExecutiveProductLogo({
  product,
  size = 36,
  decorative = true,
  className = "",
}: ExecutiveProductLogoProps) {

  const logo = PRODUCT_LOGOS[product];

  return (
    <img
      src={logo.src}
      alt={decorative ? "" : logo.label}
      width={size}
      height={size}
      draggable={false}
      decoding="async"
      className={`
        shrink-0 object-contain
        ${className}
      `}
      style={{
        width: size,
        height: size,
      }}
    />
  );
}

/* =========================================
   Component Notes

   - Locally stored SVG assets.
   - No external runtime image requests.
   - Consistent product branding.
   - Configurable logo dimensions.
   - Transparent image backgrounds.
   - Accessible alternative text.
   - No changes to analytics or security.

   ========================================= */

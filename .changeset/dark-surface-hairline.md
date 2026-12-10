---
'@bgd-labs/icons': minor
'@bgd-labs/icons-react': minor
---

Keep dark logos readable on dark backgrounds. `IconMeta.darkEdge` marks the 74 icons whose outline disappears on a dark surface, and `DARK_SURFACE_FILTER` draws a faint hairline that follows their shape. In React, pass `surface="dark"` to `<Icon>` or `IconProvider`. The art itself is unchanged, and the default `light` surface renders as before.

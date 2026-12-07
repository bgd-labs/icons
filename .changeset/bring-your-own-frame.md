---
'@bgd-labs/icons-react': major
---

Remove the built-in Aave frames. The library no longer ships any frame artwork; `FrameWrapper` takes yours.

- `FrameWrapper`'s `frame` prop takes the ring artwork as a React node instead of a frame name (`'a'`, `'stk'`, `'wa'`, `'stkwa'`). The artwork gets the frame size as `width`/`height` unless it sets its own. The `mono` prop is gone; colour your artwork directly.
- `Web3Icon` no longer accepts `assetTag`.
- `FrameWrapper` now centres the icon exactly. An inline child such as `<Icon>` used to sit on the text baseline, so the page's line height pushed it below centre.

To keep a frame, pass your own SVG:

```tsx
const ring = (
  <svg viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="15" stroke="#9896ff" strokeWidth="2" />
  </svg>
)

<FrameWrapper frame={ring}>
  <UsdcIcon />
</FrameWrapper>
```

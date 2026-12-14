// Use available points rather than a model name. Folding and split view can change both axes.
export function windowLayout(width: number, height: number, tablet = false) {
  const compact = width < 370;
  const short = height < 480;
  const columns = width >= 700;
  const shelfWidth = tablet ? 1080 : 980;
  const pageWidth = tablet ? 736 : 660;
  const gutter = compact ? 14 : columns ? 28 : 22;
  const imageHeight = Math.max(140, Math.floor(height * (short ? .66 : .72)));
  return { compact, short, columns, shelfWidth, pageWidth, gutter, imageHeight,
    choiceHeight: Math.round(height * (short ? .4 : .46)),
    headerHeight: short ? 52 : 54 };
}

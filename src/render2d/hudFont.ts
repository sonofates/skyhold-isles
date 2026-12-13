/**
 * The painted-UI font stack, kept apart from hudText.ts (which needs Pixi) so the title screen and
 * world map can name it without loading the renderer (docs/handoff-perf.md).
 * 'Fredoka TR' supplies the Turkish letters Fredoka lacks (ş Ş ğ Ğ İ; ui/fredokaTr.css).
 */
export const HUD_FONT = '"Fredoka Variable", "Fredoka TR", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';

/** Load both faces before the first canvas render, including the standalone demo. */
export function loadHudFonts(): Promise<unknown> {
  return Promise.all([
    document.fonts.load(`700 32px ${HUD_FONT}`, 'Aa'), // i18n-ignore (font probe)
    document.fonts.load(`700 32px ${HUD_FONT}`, 'ğşıİçöüĞŞÇÖÜ'),
    document.fonts.load(`600 32px ${HUD_FONT}`, 'ğşıİçöüĞŞÇÖÜ'),
    // WebKit may resolve the stack after loading only the first family.
    document.fonts.load('700 32px "Fredoka TR"', 'şŞğĞİ'),
    document.fonts.load('600 32px "Fredoka TR"', 'şŞğĞİ'),
  ]).catch(() => undefined);
}

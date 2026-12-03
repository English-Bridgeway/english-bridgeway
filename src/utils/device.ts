/**
 * True on an iPhone or iPad (iPadOS Safari reports itself as a Mac with touch).
 * Safari there cannot tell which UPI apps are installed, so a Google Pay or PhonePe
 * button for an app that isn't installed shows "Safari cannot open the page".
 */
export function onIPhone(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

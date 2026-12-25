/**
 * Tuşun klavyedeki yeri: Fransız (AZERTY) klavyesinde de yürüme tuşları aynı yerde durur, sayılar da shift
 * istemez. Yeri bilinmeyen (sanal klavye) tuşta yazdığı harf kullanılır.
 */
export function keyOf(e: KeyboardEvent): string {
  const m = /^(?:Key|Digit)(.)$/.exec(e.code);
  return (m ? m[1] : e.key).toLowerCase();
}

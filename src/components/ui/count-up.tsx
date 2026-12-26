// 숫자가 바뀌면 자릿수마다 새 숫자까지 굴러 올라간다. 스크린리더는 실제 값만 읽는다.
// 처음 보일 때는 0에서 올라온다(globals.css .digit의 @starting-style).
export function CountUp({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="inline-flex tabular-nums">
      <span className="sr-only">{value}</span>
      {digits.map((digit, i) => (
        // 뒤에서부터 센 자리로 묶어야 9 → 10이 될 때 일의 자리가 이어서 구른다
        <span
          key={digits.length - i}
          aria-hidden="true"
          className="inline-block h-[1lh] overflow-hidden"
        >
          <span
            className="digit"
            style={{ transform: `translateY(-${Number(digit) * 10}%)` }}
          >
            {"0123456789".split("").map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

<script lang="ts">
  import { Page } from "konsta/svelte";

  let display = $state("0");
  let previous: number | null = $state(null);
  let operator: string | null = $state(null);
  let waitingForOperand = $state(false);
  let errored = $state(false);
  /** ディスプレイ上の式（表示専用） */
  let expressionText = $state("");

  function opSymbol(op: string): string {
    return op === "-" ? "−" : op;
  }

  // クリアボタンのラベル（入力中は C、初期状態は AC）
  let clearLabel = $derived(display !== "0" || errored ? "C" : "AC");

  function resetAll() {
    display = "0";
    previous = null;
    operator = null;
    waitingForOperand = false;
    errored = false;
    expressionText = "";
  }

  function clearPress() {
    if (errored) {
      resetAll();
      return;
    }
    if (display !== "0") {
      // C: 現在の入力のみクリア
      display = "0";
      waitingForOperand = false;
    } else {
      // AC: 全消去
      resetAll();
    }
  }

  function inputDigit(d: string) {
    if (errored) resetAll();
    if (waitingForOperand) {
      display = d;
      waitingForOperand = false;
      if (operator === null) {
        expressionText = "";
      }
    } else {
      // 桁数制限（表示崩れ防止）
      if (display.replace("-", "").replace(".", "").length >= 12) return;
      display = display === "0" ? d : display + d;
    }
  }

  function inputDot() {
    if (errored) resetAll();
    if (waitingForOperand) {
      display = "0.";
      waitingForOperand = false;
      if (operator === null) {
        expressionText = "";
      }
      return;
    }
    if (!display.includes(".")) {
      display = display + ".";
    }
  }

  function toggleSign() {
    if (errored || display === "0") return;
    display = display.startsWith("-") ? display.slice(1) : "-" + display;
  }

  function percent() {
    if (errored) return;
    const value = parseFloat(display) / 100;
    display = formatResult(value);
  }

  function calculate(a: number, b: number, op: string): number | null {
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "×":
        return a * b;
      case "÷":
        return b === 0 ? null : a / b;
      default:
        return b;
    }
  }

  function formatResult(value: number | null): string {
    if (value === null || !isFinite(value) || isNaN(value)) {
      errored = true;
      expressionText = "";
      return "エラー";
    }
    // 桁あふれを抑えつつ、余分な小数ゼロを除去
    let str = String(value);
    if (str.replace("-", "").replace(".", "").length > 12) {
      str = value.toPrecision(10);
      // 指数表記でなければ末尾ゼロを削る
      if (!str.includes("e")) {
        str = String(parseFloat(str));
      }
    }
    return str;
  }

  function performOperator(nextOperator: string) {
    if (errored) return;
    const inputValue = parseFloat(display);

    if (operator !== null && !waitingForOperand && previous !== null) {
      const result = calculate(previous, inputValue, operator);
      display = formatResult(result);
      previous = result;
    } else {
      previous = inputValue;
    }

    waitingForOperand = true;
    operator = errored ? null : nextOperator;
    if (!errored && operator !== null) {
      expressionText = `${display} ${opSymbol(operator)}`;
    }
  }

  function equals() {
    if (errored || operator === null || previous === null) return;
    const inputValue = parseFloat(display);
    const result = calculate(previous, inputValue, operator);
    if (!errored) {
      // 左辺は演算子を押した時点の表示（整形済み）。previous は丸める前の値なので使わない
      expressionText = `${expressionText} ${display} =`;
    }
    display = formatResult(result);
    previous = null;
    operator = null;
    waitingForOperand = true;
  }

  // 表示中のフォントサイズ（桁数に応じて縮小）
  let displayFontClass = $derived(
    display.length > 9 ? "text-4xl" : display.length > 6 ? "text-5xl" : "text-6xl",
  );

  const funcBtn =
    "bg-[#5a5a5a] text-white text-black text-3xl active:opacity-70";
  const opBtn = "bg-[#f4962a] text-3xl text-white active:brightness-110";
  const opBtnActive = "bg-white text-3xl text-orange-500 active:brightness-95";
  const numBtn =
    "bg-[#2f2f2f] text-white text-3xl active:opacity-70";
  const baseBtn =
    "p-6 rounded-full text-3xl font-midium flex items-center justify-center transition select-none";

  function isActiveOp(op: string): boolean {
    return operator === op && waitingForOperand;
  }
</script>

<Page
  class="bg-black text-white transition-colors duration-300"
>
  <div class="h-full flex flex-col min-h-0 pb-10" >

    <!-- ディスプレイ -->
    <div
      class="flex-1 flex flex-col items-end justify-end px-6 pb-4 min-h-0 overflow-hidden gap-1"
    >
      <div
        class="w-full min-h-[1.25rem] text-lg text-gray-400 tabular-nums truncate text-right leading-tight"
        dir="rtl"
      >
        <span dir="ltr">{expressionText}</span>
      </div>
      <div
        class="{displayFontClass} font-bold tabular-nums truncate max-w-full text-right"
      >
        {display}
      </div>
    </div>

    <!-- キーパッド -->
    <div class="grid grid-cols-4 gap-3 px-5 pb-6">
      <button class="{baseBtn} {funcBtn} " onclick={clearPress}>{clearLabel}</button>
      <button class="{baseBtn} {funcBtn} " onclick={toggleSign}>±</button>
      <button class="{baseBtn} {funcBtn} " onclick={percent}>％</button>
      <button
        class="{baseBtn}  {isActiveOp('÷') ? opBtnActive : opBtn}"
        onclick={() => performOperator("÷")}>÷</button
      >

      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("7")}>7</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("8")}>8</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("9")}>9</button>
      <button
        class="{baseBtn}  {isActiveOp('×') ? opBtnActive : opBtn}"
        onclick={() => performOperator("×")}>×</button
      >

      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("4")}>4</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("5")}>5</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("6")}>6</button>
      <button
        class="{baseBtn}  {isActiveOp('-') ? opBtnActive : opBtn}"
        onclick={() => performOperator("-")}>−</button
      >

      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("1")}>1</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("2")}>2</button>
      <button class="{baseBtn} {numBtn} " onclick={() => inputDigit("3")}>3</button>
      <button
        class="{baseBtn}  {isActiveOp('+') ? opBtnActive : opBtn}"
        onclick={() => performOperator("+")}>+</button
      >

      <button
        class="{baseBtn}  {numBtn} col-span-2 items-center pl-7"
        onclick={() => inputDigit("0")}>0</button
      >
      <button class="{baseBtn} {numBtn} " onclick={inputDot}>.</button>
      <button class="{baseBtn} {opBtn} " onclick={equals}>=</button>
    </div>
  </div>
</Page>

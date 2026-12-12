<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Block,
    BlockTitle,
    Button,
    List,
    ListItem,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { isEnvBrowser } from "../../../utils/misc";
  import { phoneState } from "../../../store/phone";
  import { JAMMER_DIFFICULTY } from "./jammerDifficulty";

  type Phase = "idle" | "running" | "dead";

  interface MathQuestion {
    left: number;
    right: number;
    op: "+" | "−";
    answer: number;
  }

  const KEYS = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "消す",
    "0",
    "答える",
  ] as const;

  let phase: Phase = $state("idle");
  let gauge = $state<number>(JAMMER_DIFFICULTY.startGauge);
  let question: MathQuestion | null = $state(null);
  let input = $state("");
  let remainingMs = $state<number>(JAMMER_DIFFICULTY.questionTimeMs);
  let lastResult: "正解" | "不正解" | "時間切れ" | null = $state(null);

  let sessionActive = false;
  let questionToken = 0;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let questionTimer: ReturnType<typeof setInterval> | null = null;

  const remainingSec = $derived((remainingMs / 1000).toFixed(1));
  const timePercent = $derived(
    Math.max(
      0,
      Math.min(100, (remainingMs / JAMMER_DIFFICULTY.questionTimeMs) * 100),
    ),
  );

  function previewJammerPhase(): Phase | null {
    if (!isEnvBrowser() || typeof window === "undefined") return null;
    const value = new URLSearchParams(window.location.search).get("jammer");
    if (value === "running" || value === "dead" || value === "idle") {
      return value;
    }
    return null;
  }

  function makeQuestion(): MathQuestion {
    let left = 10 + Math.floor(Math.random() * 90);
    let right = 10 + Math.floor(Math.random() * 90);
    const add = Math.random() < 0.5;
    if (!add && right > left) {
      const swap = left;
      left = right;
      right = swap;
    }
    return {
      left,
      right,
      op: add ? "+" : "−",
      answer: add ? left + right : left - right,
    };
  }

  function clearQuestionTimer() {
    if (questionTimer !== null) {
      clearInterval(questionTimer);
      questionTimer = null;
    }
  }

  function clearHeartbeat() {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function sendHeartbeat() {
    if (!sessionActive || gauge <= 0) return;
    fetchNui("jammerHeartbeat", { gauge }).catch((err) => {
      console.error("jammerHeartbeat failed:", err);
    });
  }

  function startHeartbeat() {
    clearHeartbeat();
    heartbeatTimer = setInterval(sendHeartbeat, JAMMER_DIFFICULTY.heartbeatMs);
    sendHeartbeat();
  }

  function beginQuestion() {
    questionToken += 1;
    const token = questionToken;
    question = makeQuestion();
    input = "";
    remainingMs = JAMMER_DIFFICULTY.questionTimeMs;
    const startedAt = Date.now();

    clearQuestionTimer();
    questionTimer = setInterval(() => {
      if (token !== questionToken) return;
      remainingMs = Math.max(
        0,
        JAMMER_DIFFICULTY.questionTimeMs - (Date.now() - startedAt),
      );
      if (remainingMs <= 0) {
        applyMiss("時間切れ");
      }
    }, 50);
  }

  function cutEffect() {
    sessionActive = false;
    questionToken += 1;
    clearQuestionTimer();
    clearHeartbeat();
    question = null;
    input = "";
    remainingMs = 0;
    phase = "dead";
    fetchNui("jammerStop").catch((err) => {
      console.error("jammerStop failed:", err);
    });
  }

  function applyMiss(reason: "不正解" | "時間切れ") {
    if (!sessionActive || phase !== "running") return;
    clearQuestionTimer();
    lastResult = reason;
    gauge = Math.max(0, gauge - JAMMER_DIFFICULTY.penalty);
    if (gauge <= 0) {
      cutEffect();
      return;
    }
    beginQuestion();
  }

  function applyHit() {
    if (!sessionActive || phase !== "running") return;
    lastResult = "正解";
    gauge = Math.min(
      JAMMER_DIFFICULTY.startGauge,
      gauge + JAMMER_DIFFICULTY.recover,
    );
    beginQuestion();
  }

  function submitAnswer() {
    if (!sessionActive || phase !== "running" || question === null) return;
    if (input === "") return;
    clearQuestionTimer();
    const value = Number(input);
    if (!Number.isFinite(value)) {
      applyMiss("不正解");
      return;
    }
    if (value === question.answer) {
      applyHit();
    } else {
      applyMiss("不正解");
    }
  }

  function onKey(key: (typeof KEYS)[number]) {
    if (phase !== "running") return;
    if (key === "消す") {
      input = input.slice(0, -1);
      return;
    }
    if (key === "答える") {
      submitAnswer();
      return;
    }
    if (input.length >= 3) return;
    input += key;
  }

  async function startJammer() {
    if (sessionActive) return;
    lastResult = null;
    gauge = JAMMER_DIFFICULTY.startGauge;
    phase = "running";
    sessionActive = true;
    try {
      await fetchNui("jammerStart");
    } catch (err) {
      console.error("jammerStart failed:", err);
    }
    startHeartbeat();
    beginQuestion();
  }

  async function stopJammer() {
    if (!sessionActive) return;
    sessionActive = false;
    questionToken += 1;
    clearQuestionTimer();
    clearHeartbeat();
    try {
      await fetchNui("jammerStop");
    } catch (err) {
      console.error("jammerStop failed:", err);
    }
  }

  function closeApp() {
    void stopJammer();
    phoneState.update((s) => ({ ...s, activeApp: null }));
  }

  onMount(() => {
    const preview = previewJammerPhase();
    if (preview === "running") {
      void startJammer();
    } else if (preview === "dead") {
      gauge = 0;
      phase = "dead";
    }
  });

  onDestroy(() => {
    void stopJammer();
  });
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
>
  <Navbar title="ジャマー" class="ui-navbar">
    {#snippet left()}
      <NavbarBackLink text="閉じる" onclick={closeApp} />
    {/snippet}
  </Navbar>

  <div class="flex-1 overflow-y-auto no-scrollbar pb-6">
    {#if phase === "idle"}
      <BlockTitle>電波妨害</BlockTitle>
      <Block strong inset>
        制限時間内に計算問題へ答えて、耐力を保ってください。尽きると効果が切れます。切れたら開始し直します。
      </Block>
      <Block>
        <Button rounded large onclick={startJammer}>ジャマーを開始</Button>
      </Block>
    {:else if phase === "dead"}
      <BlockTitle>効果が切れた</BlockTitle>
      <Block strong inset>
        耐力が尽きました。妨害は止まっています。続けるには開始し直してください。
      </Block>
      <List strong inset>
        <ListItem title="耐力" after="0%" />
      </List>
      <Block>
        <Button rounded large onclick={startJammer}>開始し直し</Button>
      </Block>
    {:else}
      <List strong inset>
        <ListItem title="耐力" after={`${gauge}%`} />
        <ListItem title="残り時間" after={`${remainingSec}秒`} />
        {#if lastResult}
          <ListItem title="直前" after={lastResult} />
        {/if}
      </List>
      <Block strong inset>
        <div
          class="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/20"
        >
          <div class="h-full bg-black dark:bg-white" style="width: {gauge}%"></div>
        </div>
        <div
          class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/20"
        >
          <div
            class="h-full bg-black dark:bg-white"
            style="width: {timePercent}%"
          ></div>
        </div>
      </Block>

      <Block strong inset class="text-center">
        <div class="text-3xl font-bold tabular-nums">
          {question ? `${question.left} ${question.op} ${question.right}` : "…"}
        </div>
        <div class="mt-2 text-2xl font-bold tabular-nums">
          {input === "" ? "—" : input}
        </div>
      </Block>

      <Block>
        <div class="grid grid-cols-3 gap-2">
          {#each KEYS as key}
            <Button rounded outline={key === "消す"} onclick={() => onKey(key)}
              >{key}</Button
            >
          {/each}
        </div>
      </Block>
    {/if}
  </div>
</Page>

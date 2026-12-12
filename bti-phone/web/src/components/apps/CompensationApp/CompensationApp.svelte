<script lang="ts">
  import { onMount } from "svelte";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Block,
    Button,
    Preloader,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { isEnvBrowser } from "../../../utils/misc";
  import { phoneState } from "../../../store/phone";

  interface RunTarget {
    id: string;
    label: string;
  }

  interface ScriptTarget {
    id: string;
    label: string;
    runs: RunTarget[];
  }

  interface UnderstoodData {
    run: string;
    runLabel: string;
    script?: string;
    scriptLabel?: string;
    kind: string;
    phase: string;
  }

  interface SubmitResponse {
    ok: boolean;
    claimId?: string;
    understood?: UnderstoodData;
    action?: string;
    detail?: string;
    message?: string;
    reason?: string;
  }

  interface ConfirmResponse {
    ok: boolean;
    status: "実行" | "却下" | "未達" | string;
    message?: string;
    reason?: string;
    action?: string;
    detail?: string;
  }

  type Step = "select_script" | "input_details" | "confirm" | "result";

  let step: Step = $state("select_script");
  let loading: boolean = $state(true);
  let submitting: boolean = $state(false);
  let errorMessage: string | null = $state(null);

  let scripts: ScriptTarget[] = $state([]);
  let selectedScriptId: string | null = $state(null);
  let selectedRunId: string | null = $state(null);

  let situationText: string = $state("");
  const MAX_TEXT_LEN = 400;

  let submitResult: SubmitResponse | null = $state(null);
  let confirmResult: ConfirmResponse | null = $state(null);

  const selectedScript = $derived(
    scripts.find((s) => s.id === selectedScriptId) ?? null
  );

  const selectedRun = $derived(
    selectedScript?.runs.find((r) => r.id === selectedRunId) ?? null
  );

  const textRemaining = $derived(MAX_TEXT_LEN - situationText.length);
  const isOverLimit = $derived(textRemaining < 0);

  function closeApp() {
    phoneState.update((s) => ({ ...s, activeApp: null }));
  }

  async function loadScripts() {
    loading = true;
    errorMessage = null;

    if (isEnvBrowser()) {
      const q = new URLSearchParams(window.location.search);
      const isMockEmpty = q.get("empty") === "1";
      if (isMockEmpty) {
        scripts = [];
        loading = false;
        return;
      }
      // ブラウザプレビュー用モックデータ
      scripts = [
        {
          id: "bti-chopheist",
          label: "車の解体強盗",
          runs: [{ id: "A17", label: "22:31 完了" }],
        },
        {
          id: "bti-houserobbery",
          label: "空き巣",
          runs: [],
        },
      ];
      selectedScriptId = scripts[0].id;
      if (scripts[0].runs.length > 0) {
        selectedRunId = scripts[0].runs[0].id;
      }
      loading = false;
      return;
    }

    try {
      const res = await fetchNui<{
        ok?: boolean;
        scripts?: ScriptTarget[];
        unavailable?: boolean;
        message?: string;
      }>("compensation:getScripts");

      if (res?.unavailable) {
        errorMessage = res.message || "補償デスクは現在準備中です。";
        scripts = [];
        return;
      }

      if (res?.ok && Array.isArray(res.scripts)) {
        scripts = res.scripts.map((s) => ({
          id: s.id,
          label: s.label || s.id,
          runs: Array.isArray(s.runs) ? s.runs : [],
        }));
        if (scripts.length > 0) {
          selectedScriptId = scripts[0].id;
          if (scripts[0].runs.length > 0) {
            selectedRunId = scripts[0].runs[0].id;
          }
        }
      } else {
        errorMessage = res?.message || "作戦一覧の取得に失敗しました。";
        scripts = [];
      }
    } catch (err) {
      console.error("Failed to load compensation scripts:", err);
      errorMessage = "作戦一覧の取得に失敗しました。ネットワークを確認してください。";
      scripts = [];
    } finally {
      loading = false;
    }
  }

  function handleSelectScript(script: ScriptTarget) {
    selectedScriptId = script.id;
    if (script.runs.length > 0) {
      selectedRunId = script.runs[0].id;
    } else {
      selectedRunId = null;
    }
  }

  function handleSelectRun(run: RunTarget) {
    selectedRunId = run.id;
  }

  async function handleSubmitDetails() {
    if (isOverLimit || submitting) return;
    submitting = true;
    errorMessage = null;

    if (isEnvBrowser()) {
      const scriptLabel = selectedScript?.label ?? "車の解体強盗";
      const runLabel = selectedRun?.label ?? "22:31 完了";
      submitResult = {
        ok: true,
        claimId: "claim-browser-demo-001",
        understood: {
          run: selectedRunId ?? "A17",
          runLabel: runLabel,
          script: selectedScriptId ?? "bti-chopheist",
          scriptLabel: scriptLabel,
          kind: "未受領",
          phase: "完了",
        },
        action: "報酬の再支給",
        detail: "妨害装置 × 1",
      };
      step = "confirm";
      submitting = false;
      return;
    }

    try {
      const res = await fetchNui<SubmitResponse>("compensation:submit", {
        script: selectedScriptId,
        runId: selectedRunId,
        text: situationText.trim(),
      });

      if (res?.ok && res.understood) {
        submitResult = {
          ...res,
          understood: {
            ...res.understood,
            scriptLabel:
              res.understood.scriptLabel ||
              selectedScript?.label ||
              res.understood.script ||
              "作戦",
          },
        };
        step = "confirm";
      } else {
        errorMessage =
          res?.reason || res?.message || "申請内容の解釈が完了しませんでした。内容を見直してください。";
      }
    } catch (err) {
      console.error("Failed to submit compensation details:", err);
      errorMessage = "申告送信で通信エラーが発生しました。もう一度お試しください。";
    } finally {
      submitting = false;
    }
  }

  async function handleConfirmClaim() {
    if (submitting) return;
    submitting = true;
    errorMessage = null;

    if (isEnvBrowser()) {
      const q = new URLSearchParams(window.location.search);
      const statusParam = q.get("status");
      if (statusParam === "rejected") {
        confirmResult = {
          ok: false,
          status: "却下",
          reason: "その回に未払いの報酬はありません",
        };
      } else if (statusParam === "undelivered") {
        confirmResult = {
          ok: false,
          status: "未達",
          message: "渡せませんでした。記録は残しています",
        };
      } else {
        confirmResult = {
          ok: true,
          status: "実行",
          message: "妨害装置を1個渡しました",
          action: "報酬の再支給",
          detail: "妨害装置 × 1",
        };
      }
      step = "result";
      submitting = false;
      return;
    }

    try {
      const res = await fetchNui<ConfirmResponse>("compensation:confirm", {
        claimId: submitResult?.claimId,
      });

      if (res) {
        confirmResult = res;
        step = "result";
      } else {
        confirmResult = {
          ok: false,
          status: "未達",
          message: "渡せませんでした。記録は残しています",
        };
        step = "result";
      }
    } catch (err) {
      console.error("Failed to confirm claim:", err);
      confirmResult = {
        ok: false,
        status: "未達",
        message: "通信エラーが発生しました。記録は残しています",
      };
      step = "result";
    } finally {
      submitting = false;
    }
  }

  onMount(() => {
    if (isEnvBrowser()) {
      const q = new URLSearchParams(window.location.search);
      const stepParam = q.get("step");
      if (stepParam === "2") {
        step = "input_details";
        selectedScriptId = "bti-chopheist";
        selectedRunId = "A17";
        scripts = [
          {
            id: "bti-chopheist",
            label: "車の解体強盗",
            runs: [{ id: "A17", label: "22:31 完了" }],
          },
        ];
        loading = false;
        return;
      } else if (stepParam === "3") {
        step = "confirm";
        submitResult = {
          ok: true,
          claimId: "claim-preview",
          understood: {
            run: "A17",
            runLabel: "22:31 完了",
            script: "bti-chopheist",
            scriptLabel: "車の解体強盗",
            kind: "未受領",
            phase: "完了",
          },
          action: "報酬の再支給",
          detail: "妨害装置 × 1",
        };
        loading = false;
        return;
      } else if (stepParam === "4") {
        step = "result";
        const statusParam = q.get("status");
        if (statusParam === "rejected") {
          confirmResult = {
            ok: false,
            status: "却下",
            reason: "その回に未払いの報酬はありません",
          };
        } else if (statusParam === "undelivered") {
          confirmResult = {
            ok: false,
            status: "未達",
            message: "渡せませんでした。記録は残しています",
          };
        } else {
          confirmResult = {
            ok: true,
            status: "実行",
            message: "妨害装置を1個渡しました",
            action: "報酬の再支給",
            detail: "妨害装置 × 1",
          };
        }
        loading = false;
        return;
      }
    }
    loadScripts();
  });
</script>

<Page class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar">
  <!-- Navbar: .ui-navbar を使用（nui_conventions.md §3-1） -->
  {#if step === "select_script"}
    <Navbar title="補償" class="ui-navbar">
      {#snippet left()}
        <NavbarBackLink text="閉じる" onclick={closeApp} />
      {/snippet}
    </Navbar>
  {:else if step === "input_details"}
    <Navbar title="状況の入力" class="ui-navbar">
      {#snippet left()}
        <NavbarBackLink text="戻る" onclick={() => (step = "select_script")} />
      {/snippet}
    </Navbar>
  {:else if step === "confirm"}
    <Navbar title="申請内容の確認" class="ui-navbar">
      {#snippet left()}
        <NavbarBackLink text="戻る" onclick={() => (step = "input_details")} />
      {/snippet}
    </Navbar>
  {:else if step === "result"}
    <Navbar title="結果" class="ui-navbar">
      {#snippet left()}
        <NavbarBackLink text="完了" onclick={closeApp} />
      {/snippet}
    </Navbar>
  {/if}

  <div class="flex-1 overflow-y-auto no-scrollbar pb-8">
    {#if errorMessage}
      <Block inset strong class="my-3 p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs rounded-xl flex items-center justify-between">
        <span>{errorMessage}</span>
        <button
          type="button"
          class="text-red-500 hover:text-red-700 ml-2 font-bold text-sm flex items-center"
          onclick={() => (errorMessage = null)}
        >
          <ion-icon name="close" style="font-size: 16px;"></ion-icon>
        </button>
      </Block>
    {/if}

    <!-- ① 作戦を選ぶ -->
    {#if step === "select_script"}
      {#if loading}
        <!-- 読込中 -->
        <div class="flex flex-col items-center justify-center py-24 text-gray-500 dark:text-gray-400">
          <Preloader />
          <p class="mt-3 text-sm">作戦一覧を読み込み中...</p>
        </div>
      {:else if scripts.length === 0}
        <!-- 空: nui_conventions.md §4-2 の3状態 -->
        <Block strong inset class="text-center my-8 p-6">
          <ion-icon name="alert-circle-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
          <h2 class="mt-2 text-base font-bold text-gray-900 dark:text-white">
            対象の作戦がない
          </h2>
          <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
            補償対象となる作戦の参加記録がありません。<br />
            対象の作戦に参加した後に再度お試しください。
          </p>
          <div class="mt-5">
            <Button rounded outline class="mx-auto max-w-xs" onclick={loadScripts}>
              再読み込み
            </Button>
          </div>
        </Block>
      {:else}
        <!-- 作戦一覧 -->
        <Block class="mt-2 mb-1">
          <p class="text-xs text-gray-500 dark:text-gray-400">
            救済を申請する作戦を選択してください。
          </p>
        </Block>

        <Block class="my-2 space-y-2.5">
          {#each scripts as script (script.id)}
            {@const isSelected = selectedScriptId === script.id}
            <button
              type="button"
              class="w-full text-left p-4 rounded-2xl border-2 transition-all block {isSelected
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20 shadow-sm'
                : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1C1C1E] hover:border-gray-300 dark:hover:border-zinc-700'}"
              onclick={() => handleSelectScript(script)}
            >
              <div class="flex items-center justify-between">
                <span class="text-base font-bold text-gray-900 dark:text-white">
                  {script.label}
                </span>
                <span
                  class="w-5 h-5 rounded-full border-2 flex items-center justify-center {isSelected
                    ? 'border-blue-500 text-blue-500'
                    : 'border-gray-300 dark:border-zinc-700'}"
                >
                  {#if isSelected}
                    <span class="w-2.5 h-2.5 rounded-full bg-blue-500 block"></span>
                  {/if}
                </span>
              </div>

              {#if script.runs.length > 0}
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  直近の記録: {script.runs.length}件
                </p>
              {:else}
                <p class="mt-1 text-xs text-amber-600 dark:text-amber-400">
                  最近の記録が無い
                </p>
              {/if}
            </button>
          {/each}
        </Block>

        <!-- 選択中の作戦の記録一覧 -->
        {#if selectedScript}
          <Block class="mt-4 mb-1">
            <p class="text-xs font-bold text-gray-500 dark:text-gray-400">
              {selectedScript.label}の記録
            </p>
          </Block>

          {#if selectedScript.runs.length === 0}
            <Block strong inset class="text-center my-2 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
              <p class="text-xs font-semibold text-amber-700 dark:text-amber-300">
                最近の記録が無い
              </p>
              <p class="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                この作戦の完了履歴はありませんが、進行不能などの状況を申告することは可能です。
              </p>
            </Block>
          {:else}
            <Block class="my-2 space-y-2">
              {#each selectedScript.runs as run (run.id)}
                {@const isRunSelected = selectedRunId === run.id}
                <button
                  type="button"
                  class="w-full text-left px-4 py-3 rounded-xl border transition-all flex items-center justify-between {isRunSelected
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                    : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1C1C1E]'}"
                  onclick={() => handleSelectRun(run)}
                >
                  <div class="flex items-center gap-2">
                    <ion-icon
                      name="time-outline"
                      style="font-size: 18px;"
                      class={isRunSelected ? 'text-blue-500' : 'text-gray-400'}
                    ></ion-icon>
                    <span class="text-sm font-medium text-gray-900 dark:text-white">
                      {run.label}
                    </span>
                  </div>
                  {#if isRunSelected}
                    <ion-icon name="checkmark-circle" style="font-size: 20px;" class="text-blue-500"></ion-icon>
                  {/if}
                </button>
              {/each}
            </Block>
          {/if}

          <Block class="mt-6">
            <Button
              rounded
              large
              class="bg-blue-600 hover:bg-blue-500 text-white font-bold"
              disabled={!selectedScript}
              onclick={() => (step = "input_details")}
            >
              次へ進む
            </Button>
          </Block>
        {/if}
      {/if}

    <!-- ② 状況を書く -->
    {:else if step === "input_details"}
      <Block class="mt-2 mb-1">
        <!-- 対象サマリー -->
        <div class="p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-zinc-800">
          <p class="text-[11px] text-gray-500 dark:text-gray-400">申請対象</p>
          <p class="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
            {selectedScript?.label ?? "未選択"}
            {#if selectedRun}
              <span class="text-xs font-normal text-gray-500 dark:text-gray-400 ml-1">
                ({selectedRun.label})
              </span>
            {:else}
              <span class="text-xs font-normal text-amber-600 dark:text-amber-400 ml-1">
                (最近の記録無し)
              </span>
            {/if}
          </p>
        </div>
      </Block>

      <Block class="mt-3 mb-1">
        <p class="text-xs font-bold text-gray-700 dark:text-gray-300">
          状況の詳細（自由記述・任意）
        </p>
        <p class="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
          空欄のままでも進めます。詳しい状況があれば入力してください。
        </p>
      </Block>

      <Block class="my-2">
        <div class="relative">
          <textarea
            bind:value={situationText}
            rows="5"
            placeholder="報酬が入っていない、家から出られない、など"
            class="w-full p-3 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-zinc-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 resize-none transition-colors"
          ></textarea>
        </div>

        <div class="flex justify-end items-center mt-1 px-1">
          <span
            class="text-xs font-medium {isOverLimit
              ? 'text-red-500 font-bold'
              : 'text-gray-500 dark:text-gray-400'}"
          >
            {#if isOverLimit}
              {Math.abs(textRemaining)}文字超過
            {:else}
              残り {textRemaining} 文字
            {/if}
          </span>
        </div>
      </Block>

      <Block class="mt-6 space-y-2">
        <Button
          rounded
          large
          class="bg-blue-600 hover:bg-blue-500 text-white font-bold"
          disabled={isOverLimit || submitting}
          onclick={handleSubmitDetails}
        >
          {#if submitting}
            解析中...
          {:else}
            確認へ進む
          {/if}
        </Button>

        <Button
          rounded
          large
          outline
          class="border-gray-300 dark:border-zinc-700 text-gray-700 dark:text-gray-300 font-medium"
          disabled={submitting}
          onclick={() => (step = "select_script")}
        >
          戻る
        </Button>
      </Block>

    <!-- ③ 確認 ── 省略しない！最後の砦 -->
    {:else if step === "confirm"}
      <Block class="mt-2 mb-1 text-center">
        <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-500/10 text-blue-500 mb-2">
          <ion-icon name="help-circle" style="font-size: 32px;"></ion-icon>
        </div>
        <h2 class="text-base font-bold text-gray-900 dark:text-white">
          以下の理解でよろしいですか？
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          内容を取り違えている場合は「違う」を押して修正してください。
        </p>
      </Block>

      <!-- 人が読める形での提示 -->
      <Block strong inset class="my-4 p-5 rounded-2xl bg-white dark:bg-[#1C1C1E] border-2 border-blue-500/40 shadow-sm">
        <p class="text-xs text-blue-600 dark:text-blue-400 font-bold">理解した内容</p>
        <p class="text-base font-bold text-gray-900 dark:text-white mt-2 leading-relaxed">
          〈{submitResult?.understood?.runLabel}の{submitResult?.understood?.scriptLabel}〉の〈{submitResult?.understood?.kind}〉ですね？
        </p>

        <div class="mt-4 pt-3 border-t border-gray-100 dark:border-zinc-800 space-y-2 text-xs">
          <div class="flex justify-between">
            <span class="text-gray-500 dark:text-gray-400">対応アクション</span>
            <span class="font-bold text-gray-900 dark:text-white">
              {submitResult?.action ?? "未定"}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500 dark:text-gray-400">補償・救済詳細</span>
            <span class="font-bold text-blue-600 dark:text-blue-400">
              {submitResult?.detail ?? "─"}
            </span>
          </div>
          {#if submitResult?.understood?.phase}
            <div class="flex justify-between">
              <span class="text-gray-500 dark:text-gray-400">判定フェーズ</span>
              <span class="text-gray-700 dark:text-gray-300">
                {submitResult.understood.phase}
              </span>
            </div>
          {/if}
        </div>
      </Block>

      <!-- 本人に押させる確認ボタン -->
      <Block class="mt-6 space-y-3">
        <Button
          rounded
          large
          class="bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-sm"
          disabled={submitting}
          onclick={handleConfirmClaim}
        >
          {#if submitting}
            処理中...
          {:else}
            この内容で申請する
          {/if}
        </Button>

        <Button
          rounded
          large
          outline
          class="border-gray-300 dark:border-zinc-700 text-gray-700 dark:text-gray-300 font-medium"
          disabled={submitting}
          onclick={() => (step = "input_details")}
        >
          違う（選び直す）
        </Button>
      </Block>

    <!-- ④ 結果 -->
    {:else if step === "result"}
      {@const isSuccess = confirmResult?.status === "実行"}
      {@const isRejected = confirmResult?.status === "却下"}
      {@const isUndelivered = confirmResult?.status === "未達"}

      <Block strong inset class="text-center my-6 p-6 rounded-2xl">
        {#if isSuccess}
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 mb-2">
            <ion-icon name="checkmark-circle" style="font-size: 48px;"></ion-icon>
          </div>
          <h2 class="text-lg font-bold text-gray-900 dark:text-white mt-1">
            救済を実行しました
          </h2>
          <div class="my-4 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
            <p class="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              対応内容
            </p>
            <p class="text-base font-black text-emerald-800 dark:text-emerald-200 mt-1">
              {confirmResult?.message || confirmResult?.detail || "妨害装置を1個渡しました"}
            </p>
          </div>
        {:else if isRejected}
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-500/15 text-red-500 mb-2">
            <ion-icon name="close-circle" style="font-size: 48px;"></ion-icon>
          </div>
          <h2 class="text-lg font-bold text-gray-900 dark:text-white mt-1">
            申請は却下されました
          </h2>
          <div class="my-4 p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-left">
            <p class="text-xs text-red-600 dark:text-red-400 font-bold">
              却下の理由
            </p>
            <p class="text-sm font-bold text-red-700 dark:text-red-300 mt-1">
              {confirmResult?.reason || confirmResult?.message || "その回に未払いの報酬はありません"}
            </p>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            作戦が進行中の場合は、手順に従って作戦を続行してください。
          </p>
        {:else if isUndelivered}
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-500/15 text-amber-500 mb-2">
            <ion-icon name="warning" style="font-size: 48px;"></ion-icon>
          </div>
          <h2 class="text-lg font-bold text-gray-900 dark:text-white mt-1">
            お渡しできませんでした
          </h2>
          <div class="my-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
            <p class="text-sm font-bold text-amber-800 dark:text-amber-200">
              渡せませんでした。記録は残しています
            </p>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            持ち物の空き容量や所持品状況を確認の上、後ほど運営へお問い合わせください。
          </p>
        {:else}
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-500/15 text-gray-500 mb-2">
            <ion-icon name="information-circle" style="font-size: 48px;"></ion-icon>
          </div>
          <h2 class="text-lg font-bold text-gray-900 dark:text-white mt-1">
            処理が完了しました
          </h2>
          <p class="text-sm text-gray-700 dark:text-gray-300 mt-2">
            {confirmResult?.message || "結果を確認してください"}
          </p>
        {/if}
      </Block>

      <Block class="mt-6">
        <Button
          rounded
          large
          class="bg-blue-600 hover:bg-blue-500 text-white font-bold"
          onclick={closeApp}
        >
          閉じる
        </Button>
      </Block>
    {/if}
  </div>
</Page>

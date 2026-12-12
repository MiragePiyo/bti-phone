<script lang="ts">
  import { settingsState } from "../../../store/settings";
  import { phoneState } from "../../../store/phone";
  import { t } from "../../../store/i18n";
  import ProfileHeader from "./ProfileHeader.svelte";
  import { fetchNui } from "../../../utils/fetchNui";

  import {
    Page,
    Navbar,
    List,
    ListItem,
    ListInput,
    Toggle,
    BlockTitle,
    Block,
    NavbarBackLink,
    Range,
    Segmented,
    SegmentedButton,
  } from "konsta/svelte";

  let currentView: "main" | "language" = $state("main");
  // ローカルに複製せず $phoneState.scale を直接参照する（DBロード時の反映漏れ防止）
  let scale = $derived($phoneState.scale);

  function goBack() {
    currentView = "main";
  }

  // 設定変更をStoreに反映しつつ、NUIへ送信
  function updateSetting(key: string, value: any) {
    settingsState.update((s) => ({ ...s, [key]: value }));
    fetchNui("updateSetting", { key, value }).catch((e) => {
      console.warn("NUI Event Failed (expected in browser)", e);
    });
  }

  function updatePhone(key: string, value: any) {
    phoneState.update((s) => ({ ...s, [key]: value }));
    fetchNui("updateSetting", { key, value }).catch((e) => {
      console.warn("NUI Event Failed (expected in browser)", e);
    });
  }

  function updateTheme(isDark: boolean) {
    updatePhone("theme", isDark ? "dark" : "light");
  }

  function onScaleChange(e: Event) {
    const target = e.target as HTMLInputElement;
    updatePhone("scale", parseFloat(target.value));
  }

  let wallpaperDraft = $state($phoneState.wallpaperUrl);
  let wallpaperFocused = $state(false);

  $effect(() => {
    const url = $phoneState.wallpaperUrl;
    if (!wallpaperFocused) wallpaperDraft = url;
  });

  function onWallpaperInput(e: Event) {
    const target = e.target as HTMLInputElement;
    wallpaperDraft = target.value;
  }

  function commitWallpaper() {
    const next = wallpaperDraft.trim();
    if (next === $phoneState.wallpaperUrl) return;
    updatePhone("wallpaperUrl", next);
  }
</script>

<Page class="no-scrollbar">
  {#if currentView === "main"}
    <Navbar title={$t("settings")} class="pt-12 sticky pb-2" large={true} />

    <div class="relative">
      <!-- Profile Section -->
      <ProfileHeader />

      <!-- Appearance -->
      <BlockTitle class="uppercase">{$t("appearance")}</BlockTitle>
      <List strong inset>
        <ListItem title={$t("darkMode")}>
          {#snippet media()}
            <div
              class="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="moon" class="text-white text-base"></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <Toggle
              class="k-color-brand-green"
              checked={$phoneState.theme === "dark"}
              onChange={(e) => updateTheme(e.target.checked)}
            />
          {/snippet}
        </ListItem>

        <!-- Status Bar (home screen bar color) -->
        <List strong inset class="mt-4 mb-4">
          <Segmented strong rounded>
            <SegmentedButton
              active={($phoneState.barOverride ?? "auto") === "auto"}
              onclick={() => updatePhone("barOverride", "auto")}
            >
              {$t("barAuto")}
            </SegmentedButton>
            <SegmentedButton
              active={$phoneState.barOverride === "light"}
              onclick={() => updatePhone("barOverride", "light")}
            >
              {$t("barLight")}
            </SegmentedButton>
            <SegmentedButton
              active={$phoneState.barOverride === "dark"}
              onclick={() => updatePhone("barOverride", "dark")}
            >
              {$t("barDark")}
            </SegmentedButton>
          </Segmented>
          <p class=" flex items-center justify-center text-xs text-gray-400 dark:text-gray-500 mt-2">
            {$t("statusBarHint")}
          </p>
        </List>
      </List>

      <!-- Network -->
      <BlockTitle class="uppercase">{$t("network")}</BlockTitle>
      <List strong inset>
        <ListItem title={$t("airplaneMode")}>
          {#snippet media()}
            <div
              class="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="airplane" class="text-white text-base"></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <Toggle
              class="k-color-brand-green"
              checked={$settingsState.airplaneMode}
              onChange={(e) => updateSetting("airplaneMode", e.target.checked)}
            />
          {/snippet}
        </ListItem>
        <ListItem title={$t("wifi")}>
          {#snippet media()}
            <div
              class="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="wifi" class="text-white text-base"></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <Toggle
              class="k-color-brand-green"
              checked={$settingsState.wifi}
              onChange={(e) => updateSetting("wifi", e.target.checked)}
            />
          {/snippet}
        </ListItem>
        <ListItem title={$t("bluetooth")}>
          {#snippet media()}
            <div
              class="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="bluetooth-outline" class="text-white text-base"
              ></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <Toggle
              class="k-color-brand-green"
              checked={$settingsState.bluetooth}
              onChange={(e) => updateSetting("bluetooth", e.target.checked)}
            />
          {/snippet}
        </ListItem>
      </List>

      <!-- Cellular -->
      <BlockTitle class="uppercase">{$t("cellular")}</BlockTitle>
      <List strong inset>
        <ListItem title={$t("cellularData")}>
          {#snippet media()}
            <div
              class="w-7 h-7 bg-green-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="cellular" class="text-white text-base"></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <Toggle
              class="k-color-brand-green"
              checked={$settingsState.cellular}
              onChange={(e) => updateSetting("cellular", e.target.checked)}
            />
          {/snippet}
        </ListItem>
      </List>

      <!-- Language -->
      <BlockTitle class="uppercase">{$t("language")}</BlockTitle>
      <List strong inset>
        <ListItem
          title={$t("selectLanguage")}
          link
          onclick={() => (currentView = "language")}
        >
          {#snippet media()}
            <div
              class="w-7 h-7 bg-sky-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="globe-outline" class="text-white text-base"
              ></ion-icon>
            </div>
          {/snippet}
          {#snippet after()}
            <div class="text-gray-500 dark:text-gray-400 text-sm">
              {$phoneState.locale === "ja" ? $t("japanese") : $t("english")}
            </div>
          {/snippet}
        </ListItem>
      </List>

      <!-- Wallpaper -->
      <BlockTitle class="uppercase">{$t("wallpaper")}</BlockTitle>
      <List strong inset>
        <ListInput
          type="text"
          placeholder={$t("wallpaperUrlPlaceholder")}
          value={wallpaperDraft}
          oninput={onWallpaperInput}
          onfocus={() => (wallpaperFocused = true)}
          onblur={() => {
            wallpaperFocused = false;
            commitWallpaper();
          }}
          onkeydown={(e: KeyboardEvent) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitWallpaper();
            }
          }}
        >
          {#snippet media()}
            <div
              class="w-7 h-7 bg-pink-500 rounded-lg flex items-center justify-center"
            >
              <ion-icon name="image-outline" class="text-white text-base"
              ></ion-icon>
            </div>
          {/snippet}
        </ListInput>
      </List>

      <!-- Display -->
      <BlockTitle class="uppercase">{$t("display")}</BlockTitle>
      <List strong inset>
        <ListItem innerClass="flex space-x-6">
          {#snippet inner()}
            <Range
              value={scale}
              step={0.05}
              min={0.5}
              max={2.5}
              onInput={onScaleChange}
            />
            <span>{Math.round(scale * 100)} </span>
          {/snippet}
        </ListItem>
      </List>
    </div>
  {:else if currentView === "language"}
    <Navbar title={$t("language")} class="pt-12 sticky">
      {#snippet left()}
        <NavbarBackLink onclick={() => (currentView = "main")} />
      {/snippet}
    </Navbar>

    <div class="relative">
      <BlockTitle class="uppercase">{$t("selectLanguage")}</BlockTitle>
      <List strong inset>
        <ListItem
          title={$t("english")}
          onclick={() => {
            updatePhone("locale", "en");
          }}
        >
          {#snippet after()}
            {#if $phoneState.locale === "en"}
              <ion-icon name="checkmark" class="text-blue-500 text-xl font-bold"
              ></ion-icon>
            {/if}
          {/snippet}
        </ListItem>
        <ListItem
          title={$t("japanese")}
          onclick={() => {
            updatePhone("locale", "ja");
          }}
        >
          {#snippet after()}
            {#if $phoneState.locale === "ja"}
              <ion-icon name="checkmark" class="text-blue-500 text-xl"
              ></ion-icon>
            {/if}
          {/snippet}
        </ListItem>
      </List>
    </div>
  {/if}
</Page>

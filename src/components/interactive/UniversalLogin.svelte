<script lang="ts">
  import { onMount, tick } from "svelte";
  import { checkPhone, whoami, ApiError, getErrorMessage } from "@/lib/api";
  import { getAccessToken, saveSession, clearSession } from "@/lib/session";
  import { isValidBrMobile } from "@/lib/phone";
  import { getRoleDestination } from "@/lib/roles";
  import { safeReturnTo } from "@/components/interactive/student/workflow";
  import ErrorDialog from "@/components/ui/ErrorDialog.svelte";

  let phoneInput = $state<HTMLInputElement>();
  let phone = $state("");
  let busy = $state(false);
  let errorMessage = $state<string | null>(null);
  let isErrorDialogOpen = $state(false);
  let notFound = $state(false);

  let phoneDigits = $derived(phone.replace(/\D/g, ""));
  let isPhoneComplete = $derived(isValidBrMobile(phoneDigits));

  let mounted = $state(false);
  let checkingSession = $state(false);

  onMount(async () => {
    mounted = true;
    const urlParams = new URLSearchParams(window.location.search);
    const isExplicitSwitch =
      urlParams.has("trocar") || urlParams.has("switch") || urlParams.has("logout");
    if (isExplicitSwitch) {
      clearSession();
    }
    const telParam = urlParams.get("tel");
    if (telParam) {
      phone = formatPhone(telParam);
    }

    if (!isExplicitSwitch) {
      const hadLocalToken = Boolean(getAccessToken());
      checkingSession = true;
      try {
        const who = await whoami();
        const target = getRoleDestination(who);
        if (!target) {
          throw new Error("Não foi possível identificar a etapa da sua conta. Tente novamente.");
        }
        const safeReturn = safeReturnTo(urlParams.get("return_to"));
        window.location.replace(safeReturn || target);
        return;
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          clearSession();
        } else if (hadLocalToken) {
          errorMessage =
            failure instanceof Error ? failure.message : "Não foi possível consultar sua conta.";
          isErrorDialogOpen = true;
        }
        checkingSession = false;
      }
    }
  });

  function formatPhone(val: string) {
    const d = val.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function onInput(e: Event) {
    const target = e.target as HTMLInputElement;
    phone = formatPhone(target.value);
    target.value = phone;
    errorMessage = null;
    notFound = false;
  }

  async function closeError() {
    isErrorDialogOpen = false;
    await tick();
    phoneInput?.focus();
  }

  async function submitPhone(event: SubmitEvent) {
    event.preventDefault();
    if (busy || !isPhoneComplete) return;
    const digits = phoneDigits;
    busy = true;
    errorMessage = null;
    notFound = false;

    try {
      const res = await checkPhone(digits);

      if (res.whatsapp === false) {
        errorMessage =
          "Este número não possui WhatsApp ativo. O código é enviado exclusivamente por WhatsApp.";
        isErrorDialogOpen = true;
        busy = false;
        return;
      }

      if (!res.exists) {
        notFound = true;
        busy = false;
        return;
      }

      const safeReturn = safeReturnTo(new URLSearchParams(window.location.search).get("return_to"));
      const returnQuery = safeReturn ? `&return_to=${encodeURIComponent(safeReturn)}` : "";
      saveSession({ phone: digits, externalId: null });
      window.location.href = `/autenticacao/otp?tel=${encodeURIComponent(digits)}${returnQuery}`;
    } catch (err: unknown) {
      errorMessage = getErrorMessage(err);
      isErrorDialogOpen = true;
      busy = false;
    }
  }
</script>

<div class="w-full max-w-md mx-auto p-6 sm:p-8 rounded-3xl glass-panel border border-white/15 text-white shadow-2xl relative overflow-hidden backdrop-blur-2xl">
  <div class="flex justify-center mb-6">
    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--green)]/15 border border-[var(--green)]/30 text-xs font-semibold text-emerald-300">
      <span class="size-2 rounded-full bg-[var(--green)] animate-pulse"></span>
      Acesso Universal à Plataforma
    </div>
  </div>

  <div class="text-center mb-6">
    <h1 class="text-2xl sm:text-3xl font-display tracking-tight text-white">
      Acesse sua conta
    </h1>
    <p class="text-xs sm:text-sm text-white/70 font-sans mt-2">
      Informe seu WhatsApp com DDD para receber o código de acesso.
    </p>
  </div>

  <ErrorDialog
    isOpen={isErrorDialogOpen}
    error={errorMessage}
    primaryAction={{
      label: errorMessage?.includes("WhatsApp") ? "Corrigir Telefone" : "Tentar Novamente",
      action: closeError
    }}
    onClose={closeError}
  />

  {#if notFound}
    <div role="alert" class="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 text-center">
      Não encontramos um cadastro vinculado a este número.
      <a href="https://supletivo.net.br" class="underline font-bold text-white flex min-h-11 items-center justify-center mt-1">
        Conheça o curso e inicie sua inscrição →
      </a>
    </div>
  {/if}

  {#if checkingSession}
    <div class="py-10 text-center" aria-live="polite">
      <div class="inline-block size-8 border-2 border-white/20 border-t-[var(--yellow)] rounded-full animate-spin mb-4"></div>
      <p class="text-sm font-semibold text-white/90">Acessando seu portal...</p>
      <p class="text-xs text-white/60 mt-1">Sessão encontrada. Redirecionando...</p>
    </div>
  {:else}
    <form class="space-y-4" onsubmit={submitPhone}>
      <div>
        <label for="phone" class="block text-xs font-semibold uppercase tracking-wider text-white/80 mb-2">
          Seu WhatsApp:
        </label>
        <div class="relative">
          <svg aria-hidden="true" class="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-emerald-400 opacity-90 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <input
            id="phone"
            data-hydrated={mounted}
            type="tel"
            inputmode="numeric"
            autocomplete="tel"
            placeholder="(11) 90000-0000"
            value={phone}
            oninput={onInput}
            bind:this={phoneInput}
            readonly={busy}
            aria-busy={busy}
            class="w-full h-12 pl-12 pr-12 rounded-xl bg-white/5 border border-white/20 text-white placeholder-white/70 text-base font-medium focus:outline-none focus:border-[var(--yellow)] focus-visible:ring-2 focus-visible:ring-[var(--yellow)]/40 transition-colors duration-200"
          />
          {#if busy}
            <div class="absolute right-4 top-1/2 -translate-y-1/2">
              <span class="inline-block size-5 border-2 border-white/30 border-t-[var(--yellow)] rounded-full animate-spin"></span>
            </div>
          {/if}
        </div>
      </div>

      <div class="pt-2 text-center" role="status" aria-atomic="true">
        {#if busy}
          <div class="inline-flex items-center gap-2 text-xs text-[var(--yellow)] font-medium">
            <span class="size-1.5 rounded-full bg-[var(--yellow)] animate-ping"></span>
            Validando número e gerando acesso...
          </div>
        {:else if isPhoneComplete && !notFound && !errorMessage}
          <div class="inline-flex items-center gap-2 text-xs text-emerald-400 font-medium">
            Número completo
          </div>
        {:else if !isPhoneComplete}
          <div class="text-xs text-white/70">
            Digite os 11 dígitos do seu celular.
          </div>
        {/if}
      </div>
      <button type="submit" class="btn w-full disabled:opacity-60" disabled={!isPhoneComplete} aria-disabled={busy || !isPhoneComplete}>
        Continuar
      </button>
    </form>

    <div
      class="mt-6 pt-6 border-t border-white/10 text-center text-xs text-white/60"
      data-testid="signup-hint"
    >
      Ainda não possui cadastro? A matrícula começa pelo site
      <a href="https://supletivo.net.br" class="underline font-bold text-white">supletivo.net.br</a>.
    </div>
  {/if}
</div>

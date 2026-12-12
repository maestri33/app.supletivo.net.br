import { normalizeCatalogPricing, type Pricing } from "@/lib/payment";
import { fetchJsonWithDeadline } from "./deadline";

/** Keep this request on the server because URL_BACKEND is private. */
export async function getPricing(runtimeEnv?: { URL_BACKEND?: string }): Promise<Pricing | null> {
  const backendUrl =
    runtimeEnv?.URL_BACKEND ??
    (typeof process !== "undefined" ? process.env?.URL_BACKEND : undefined) ??
    import.meta.env.URL_BACKEND ??
    "https://api.supletivo.net.br";

  try {
    const { response: res, data } = await fetchJsonWithDeadline<Pricing>(
      `${backendUrl}/v1/catalog/pricing`,
      { cache: "no-store" },
    );
    if (!res.ok || !data) return null;
    return normalizeCatalogPricing(data);
  } catch {
    return null;
  }
}

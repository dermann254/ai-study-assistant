import { getToolCountries } from "@/lib/tools-data";

// Country codes, not language codes: ar is Argentina, ae is UAE, jp is Japan.
const SUPPORTED_SALARY_COUNTRIES = new Set(["de", "fr", "es", "it", "pt", "jp", "ae"]);

export function getSalaryCountries(codes: string[]) {
  return getToolCountries(codes).filter((country) => SUPPORTED_SALARY_COUNTRIES.has(country.code));
}

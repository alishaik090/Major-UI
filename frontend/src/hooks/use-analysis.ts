import { useCallback, useState } from "react";
import { apiClient } from "../config/api";
import { analysisResultSchema, type AnalysisResult, type Organ } from "../types/analysis";

interface GatewayError {
  error?: { message?: string };
}

export function useAnalysis() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const analyze = useCallback(async (image: File, organ: Organ): Promise<AnalysisResult> => {
    setIsSubmitting(true);
    setError(undefined);
    const body = new FormData();
    body.append("image", image);
    body.append("organ", organ);
    try {
      if (import.meta.env.VITE_USE_MOCKS === "true") {
        const { createMockAnalysis } = await import("../mocks/analysis");
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        return createMockAnalysis(organ, image.name);
      }
      const response = await apiClient.post<unknown>("/predict", body);
      return analysisResultSchema.parse(response.data);
    } catch (caught) {
      const gatewayError = caught as { response?: { data?: GatewayError }; message?: string };
      const message = gatewayError.response?.data?.error?.message ?? gatewayError.message ?? "Unable to complete the analysis request.";
      setError(message);
      throw new Error(message);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return { analyze, isSubmitting, error, clearError: () => setError(undefined) };
}

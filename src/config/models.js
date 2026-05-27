/**
 * Model & Provider Configuration
 * 
 * Edit this file to add/remove AI models and providers.
 * Each model needs: id, name, and optionally defaultRpm.
 * Custom models also need an endpoint URL.
 */

export const PROVIDERS = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    models: [
      { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', default: true, defaultRpm: 15 },
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', defaultRpm: 10 },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', defaultRpm: 5 },
      // Add or remove Gemini models here
    ],
  },
  custom: {
    id: 'custom',
    name: 'Custom Model',
    models: [
      // Add your own GPU-hosted models here. Example:
      // {
      //   id: 'my-myanmar-model',
      //   name: 'My Fine-tuned Myanmar Model',
      //   endpoint: 'https://your-gpu-server.com/api/translate',
      //   defaultRpm: 30,
      // },
    ],
  },
};

/**
 * Get the default model across all providers
 */
export function getDefaultModel() {
  for (const provider of Object.values(PROVIDERS)) {
    const defaultModel = provider.models.find(m => m.default);
    if (defaultModel) {
      return { provider: provider.id, model: defaultModel };
    }
  }
  // Fallback to first model of first provider
  const firstProvider = Object.values(PROVIDERS)[0];
  return { provider: firstProvider.id, model: firstProvider.models[0] };
}

/**
 * Get all models as a flat array with provider info attached
 */
export function getAllModels() {
  const models = [];
  for (const provider of Object.values(PROVIDERS)) {
    for (const model of provider.models) {
      models.push({
        ...model,
        providerId: provider.id,
        providerName: provider.name,
      });
    }
  }
  return models;
}

/**
 * Find a model by its ID across all providers
 */
export function findModelById(modelId) {
  for (const provider of Object.values(PROVIDERS)) {
    const model = provider.models.find(m => m.id === modelId);
    if (model) {
      return { provider: provider.id, model };
    }
  }
  return null;
}

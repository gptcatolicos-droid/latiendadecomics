// Keep storefront latency and editorial generation independently configurable.
export const chatModel=process.env.OPENAI_CHAT_MODEL || 'gpt-5.4-mini';
export const editorialModel=process.env.OPENAI_EDITORIAL_MODEL || 'gpt-5.4';

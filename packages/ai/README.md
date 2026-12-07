# Editorial AI

Enable translation in Editorial AI and choose a target locale configured for the site. Open a post or page and choose **Create translated draft**. The action translates the saved title and optional excerpt, then opens an unpublished draft in the selected locale. The draft shares the source entry's translation group. The action leaves the source unchanged.

Only the title, optional excerpt, and target locale are sent to the selected provider in a translation prompt. The plugin uses content read access for the source, content write access for creating the draft, and scoped network access for the provider. The provider call does not include the article body, attachments, or site visitor data.

| Provider              | Host                                | Configuration                                                                                                                |
| --------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| OpenAI                | `api.openai.com`                    | OpenAI API key                                                                                                               |
| Anthropic             | `api.anthropic.com`                 | Anthropic API key                                                                                                            |
| Google Gemini         | `generativelanguage.googleapis.com` | Google AI API key and Gemini model                                                                                           |
| Cloudflare Workers AI | `api.cloudflare.com`                | Cloudflare API token, account ID, and model                                                                                  |
| Cloudflare AI Gateway | `gateway.ai.cloudflare.com`         | Cloudflare token, account ID, gateway ID, and model. OpenAI and Google AI Studio routes also use the respective provider key |

Set credentials in the plugin's secret settings. Missing credentials, an unavailable entry, an invalid target, a failed provider request, and incomplete output return an editor message without creating a draft.

The default models are GPT-6 Luna, Claude Haiku 4.5, Gemini 3.6 Flash, and Llama 3.3 70B Instruct FP8 Fast on Workers AI. Existing settings that use an earlier default model are mapped to its replacement. AI Gateway needs a model supported by the selected upstream.

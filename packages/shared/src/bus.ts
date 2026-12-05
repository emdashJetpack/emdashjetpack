/** Cross-plugin event names for optional site wiring (no shared sandbox memory). */
export type JetpackBusEventType =
	| "lead.captured"
	| "newsletter.subscribed"
	| "content.published";

export interface JetpackLeadCapturedPayload {
	email: string;
	name?: string;
	source: string;
	tags: string[];
}
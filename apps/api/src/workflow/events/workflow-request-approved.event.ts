export const WORKFLOW_REQUEST_APPROVED = 'workflow.request.approved';

/**
 * Emitted once, when a WorkflowRequest reaches APPROVED status. Domain
 * modules (Leave, Overtime, ...) listen for this instead of the engine
 * calling into them directly — the engine has no import of, or knowledge
 * of, Leave/Overtime/etc. This is what "Phase 2+ modules configure the
 * engine, they don't reimplement it" means in code, not just in the schema
 * comment.
 */
export class WorkflowRequestApprovedEvent {
  constructor(
    public readonly requestId: string,
    public readonly entityId: string,
    public readonly requestType: string,
    public readonly requestedById: string,
    public readonly payload: Record<string, unknown>,
  ) {}
}

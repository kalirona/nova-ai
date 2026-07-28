---
Task ID: constants-update
Agent: Constants Updater
Task: Add workflow templates, FAQs, agent templates, document templates

Work Log:
- Read existing /home/z/my-project/src/lib/constants.ts to understand current exports
- Read /home/z/my-project/src/lib/types.ts to identify DOCUMENT_TYPES ids
- Added WORKFLOW_TEMPLATES (5 templates), MARKETPLACE_FEATURED, FAQ_ITEMS (12 items, 4 categories), AGENT_TEMPLATES (6 templates), DOCUMENT_TEMPLATES (6 templates)
- All existing exports preserved unchanged
- Lint passes clean

Stage Summary:
- 5 new exported constants added
- Document types mapped to existing DOCUMENT_TYPES ids
- Agent templates use real model IDs from AI_MODELS
- No lint errors

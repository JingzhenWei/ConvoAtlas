# Security

Treat transcripts as confidential user content and untrusted input. The server validates tool inputs and uses the authenticated HTTP principal as the owner of every database operation. The widget renders transcript material as text and has no direct access to host APIs or credentials.

Loopback mode uses a single local owner and is intended for a trusted machine. Configure private bearer tokens for controlled agent deployments, or configure OAuth for supported remote ChatGPT connections. Protect bearer tokens as secrets. OAuth mode verifies access-token signature, issuer, expiry, audience and `atlas:access` scope. The identity provider must issue unique, stable subjects and expose a compatible OAuth discovery flow. Workspace tunnel access controls are a separate layer.

Approved deletion removes the corresponding application records. Deleting a topic retains the conversation because other topics can still cite it. Workspace deletion removes transcripts, proposals and associated topics. Previously exported files and infrastructure backups remain under the operator's control.

Report issues privately to the repository maintainer with redacted reproduction details.

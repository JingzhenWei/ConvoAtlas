# Data model

- Conversation owns ordered Message records.
- TopicOccurrence links a Topic with a specific Message. Topics and conversations have a many-to-many relationship through occurrences and messages.
- TopicRelation links two topics for the same owner.
- Evidence cites a Message and stores an excerpt or conclusion.
- Decision and ActionItem reference a Topic and may cite a Message.
- ProgressEvent records lifecycle and milestone changes.
- ImportDraft stores proposals pending approval. Confirmation writes the associated conversation and topic records in one transaction.

Owner identity comes from the transport. FTS indexes topic titles and summaries. Export serializes owner records and related provenance. Deletion removes the owner's selected scope and cleans up search entries.

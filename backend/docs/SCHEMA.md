# MongoDB schema

Generated from the Mongoose models (`npm run docs:schema`). Every collection has `_id`; `timestamps` add `createdAt`/`updatedAt` unless noted.

## User  `users`

| Field | Type | Notes |
|---|---|---|
| name | String | required |
| email | String | required, unique |
| passwordHash | String | hidden (select:false) |
| googleId | String | unique |
| avatar | String |  |
| role | String enum(user / admin) | default "user" |
| refreshTokens | Array | hidden (select:false), default [] |
| lastLoginAt | Date |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"email":1}` {"unique":true}; `{"googleId":1}` {"unique":true,"sparse":true}

## UserSettings  `usersettings`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, unique, ref User |
| aiProvider | String enum(gemini / openai) | default "gemini" |
| defaultTone | String enum(formal / friendly / professional) | default "professional" |
| autoClassify | Boolean | default true |
| dailySummary | Boolean | default false |
| dailySummaryHour | Number | default 8 |
| unansweredAfterHours | Number | default 48 |
| lastDailySummaryAt | Date |  |
| timezone | String | default "UTC" |
| notifications.newEmail | Boolean | default true |
| notifications.classification | Boolean | default true |
| notifications.draftReady | Boolean | default true |
| notifications.automation | Boolean | default true |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1}` {"unique":true}

## ConnectedAccount  `connectedaccounts`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| provider | String enum(google) | default "google" |
| email | String | required |
| refreshTokenEnc | String | required, hidden (select:false) |
| accessTokenEnc | String | hidden (select:false) |
| accessTokenExpiry | Date |  |
| scopes | Array |  |
| status | String enum(active / revoked / error) | default "active" |
| historyId | String |  |
| lastSyncAt | Date |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1}`; `{"user":1,"email":1,"provider":1}` {"unique":true}

## Email  `emails`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| account | ObjectId | required, ref ConnectedAccount |
| gmailId | String | required |
| threadId | String | required |
| from | Embedded |  |
| to | Array |  |
| cc | Array |  |
| replyTo | Embedded |  |
| subject | String | default "(no subject)" |
| snippet | String |  |
| bodyText | String | hidden (select:false) |
| bodyHash | String |  |
| bodyFetchedAt | Date |  |
| labels | Array |  |
| isRead | Boolean | default false |
| isArchived | Boolean | default false |
| receivedAt | Date | required |
| messageIdHeader | String |  |
| inReplyTo | String |  |
| references | String | hidden (select:false) |
| attachments | Array |  |
| repliedAt | Date |  |
| awaitingReply | Boolean | default false |
| analysis | Embedded | hidden (select:false) |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"gmailId":1}` {"unique":true}; `{"user":1,"isArchived":1,"receivedAt":-1}`; `{"user":1,"isRead":1,"receivedAt":-1}`; `{"user":1,"threadId":1}`; `{"user":1,"awaitingReply":1}`; `{"user":1,"from.email":1}`

## EmailThread  `emailthreads`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| account | ObjectId | required, ref ConnectedAccount |
| gmailThreadId | String | required |
| subject | String |  |
| participants | Array |  |
| messageCount | Number | default 1 |
| lastMessageAt | Date |  |
| snippet | String |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"gmailThreadId":1}` {"unique":true}; `{"user":1,"lastMessageAt":-1}`

## EmailClassification  `emailclassifications`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| email | ObjectId | required, ref Email |
| category | String enum(Important / Work / Personal / Promotional / Social / Spam / Urgent) |  |
| priority | Number |  |
| urgency | String enum(low / medium / high / critical) |  |
| sentiment | String enum(positive / neutral / negative) |  |
| summary | String |  |
| recommendedAction | String enum(reply / follow_up / read / archive / ignore / review) |  |
| isImportant | Boolean | default false |
| isUrgent | Boolean | default false |
| flaggedImportant | Boolean | default false |
| flaggedUrgent | Boolean | default false |
| overridden | Boolean | default false |
| source | String enum(ai / rule / manual) | default "ai" |
| contentHash | String |  |
| promptVersion | String |  |
| provider | String |  |
| classifiedAt | Date |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"email":1}` {"unique":true}; `{"user":1,"category":1}`; `{"user":1,"isImportant":1}`; `{"user":1,"isUrgent":1}`; `{"user":1,"classifiedAt":-1}`

## EmailDraft  `emaildrafts`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| email | ObjectId | required, ref Email |
| subject | String |  |
| body | String | required |
| tone | String enum(formal / friendly / professional) | default "professional" |
| length | String enum(short / detailed) | default "short" |
| aiGenerated | Boolean | default true |
| edited | Boolean | default false |
| version | Number | default 1 |
| status | String enum(draft / sending / sent) | default "draft" |
| origin | String enum(user / automation) | default "user" |
| provider | String |  |
| sentAt | Date |  |
| gmailMessageId | String |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"createdAt":-1}`; `{"user":1,"email":1}`; `{"user":1,"status":1}`

## AutomationRule  `automationrules`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| name | String | required |
| description | String |  |
| enabled | Boolean | default true |
| trigger | String enum(email_received / email_classified / unanswered) | required |
| matchMode | String enum(all / any) | default "all" |
| conditions | Array |  |
| actions | Array |  |
| runCount | Number | default 0 |
| lastRunAt | Date |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"enabled":1,"trigger":1}`; `{"user":1,"createdAt":-1}`

## AutomationLog  `automationlogs`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| rule | ObjectId | required, ref AutomationRule |
| ruleName | String |  |
| email | ObjectId | required, ref Email |
| trigger | String enum(email_received / email_classified / unanswered) | required |
| status | String enum(running / success / partial / failed) | default "running" |
| actions | Array | default [] |
| durationMs | Number |  |
| createdAt | Date |  |

**Indexes:** `{"rule":1,"email":1,"trigger":1}` {"unique":true}; `{"user":1,"createdAt":-1}`; `{"createdAt":1}` {"expireAfterSeconds":7776000}

## Notification  `notifications`

| Field | Type | Notes |
|---|---|---|
| user | ObjectId | required, ref User |
| type | String enum(new_email / classification_done / draft_ready / automation / reminder / daily_summary / system) | required |
| title | String | required |
| message | String |  |
| data | Mixed |  |
| read | Boolean | default false |
| remindAt | Date |  |
| deliveredAt | Date |  |
| createdAt | Date |  |
| updatedAt | Date |  |

**Indexes:** `{"user":1,"read":1,"deliveredAt":-1}`; `{"deliveredAt":1,"remindAt":1}`; `{"user":1,"type":1,"createdAt":-1}`

import type { DocumentResponse } from '../services/document-api';

export type SpaceRole = 'OWNER' | 'EDITOR' | 'VIEWER';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
export type MessageType = 'USER_MESSAGE' | 'AI_QUERY' | 'AI_RESPONSE';

export interface Citation {
  pageNumber: number;
  documentId?: number;
  documentName?: string;
  quote?: string;
}

export type AiProgressStage =
  | 'analyzing' | 'retrieving' | 'writing' | 'checking' | 'rewriting' | 'saving'
  | 'completed' | 'failed';

export interface AiProgressEvent {
  requestId: string;
  sequence: number;
  stage: AiProgressStage;
  question?: string;
  fullName?: string;
}

export interface PendingAiChat extends AiProgressEvent {
  expiresAt: number;
}

export interface Message {
  requestId?: string;
  id: number;
  sender: 'user' | 'assistant';
  messageType?: MessageType;
  text: string;
  userId?: number;
  fullName?: string;
  userAvatar?: string;
  timestamp: string | Date;
  citations?: Citation[];
  selectedDocumentIds?: number[];
}

export interface SpaceMemberResponse {
  id: number;
  userId: number;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  role: SpaceRole;
  joinedAt: string;
}

export interface SpaceInvitationResponse {
  id: number;
  spaceId: number;
  spaceName: string;
  inviteCode: string;
  role: SpaceRole;
  status: InvitationStatus;
  expiresAt?: string;
  createdAt: string;
  inviterName?: string;
}

export interface SpaceJoinPreviewResponse {
  maxDocumentsPerSpace?: number | null;
  maxDocumentSizeBytes?: number;
  spaceId: number;
  spaceName: string;
  spaceDescription?: string;
  inviterName?: string;
  inviterAvatar?: string;
  role: SpaceRole;
  memberCount: number;
  documentCount: number;
  isAlreadyMember: boolean;
}

export interface SpaceResponse {
  maxDocumentsPerSpace?: number | null;
  maxDocumentSizeBytes?: number;
  id: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  lastActivityAt?: string;
  currentUserRole?: SpaceRole;
  memberCount?: number;
  documentCount?: number;
  ownerName?: string;
}

export interface DashboardResponse {
  recentSpaces: SpaceResponse[];
  processingDocuments: Array<{
    id: number;
    name: string;
    status: 'UPLOADING' | 'PARSING' | 'INDEXING';
    spaceId: number;
    spaceName: string;
    updatedAt?: string;
  }>;
  pendingMemberInvitations: SpaceMemberInvitationResponse[];
  pendingMemberInvitationCount: number;
}

export interface SpaceMemberInvitationResponse {
  id: number; spaceId: number; spaceName: string; inviterName: string; inviteeEmail: string;
  role: SpaceRole; status: InvitationStatus; createdAt: string;
}

export interface SpaceDetailResponse {
  maxDocumentsPerSpace?: number | null;
  maxDocumentSizeBytes?: number;
  id: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  currentUserRole?: SpaceRole;
  memberCount?: number;
  documents?: DocumentResponse[];
  members?: SpaceMemberResponse[];
  ownerName?: string;
}

export interface TypingNotification {
  spaceId: number;
  userId: number;
  fullName?: string;
  avatarUrl?: string;
  typing: boolean;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  result: T;
}


export interface PinnedMessageResponse {
  message: Message;
  pinnedByUserId: number;
  pinnedByName: string;
  pinnedAt: string;
}

export type Visibility = "public" | "friends" | "me";

export interface UserSummary {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Settings {
  profile_visibility: "public" | "friends";
  friends_list_visibility: "everyone" | "friends" | "me";
  friend_requests_from: "everyone" | "nobody";
  default_post_visibility: Visibility;
  show_online: boolean;
  notify_likes: boolean;
  notify_comments: boolean;
  notify_requests: boolean;
}

export interface Me extends UserSummary {
  email: string;
  bio: string;
  cover_url: string | null;
  created_at: string;
  settings: Settings;
}

export interface Media {
  id: number;
  url: string;
  type: "image" | "video";
}

export interface Post {
  id: number;
  user: UserSummary;
  content: string;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
  media: Media[];
  like_count: number;
  comment_count: number;
  liked: boolean;
}

export interface Comment {
  id: number;
  post_id: number;
  user: UserSummary;
  content: string;
  created_at: string;
}

export type FriendState = "none" | "friends" | "sent" | "received" | "self";

export interface Profile extends UserSummary {
  friend_state: FriendState;
  request_id: number | null;
  accepts_requests: boolean;
  restricted: boolean;
  bio: string;
  cover_url: string | null;
  created_at: string | null;
  post_count: number | null;
  friend_count: number | null;
  friends_visible: boolean;
}

export interface SearchResult extends UserSummary {
  state: FriendState;
  requestId: number | null;
  accepts_requests: boolean;
}

export interface FriendRequest {
  id: number;
  created_at: string;
  user: UserSummary;
}

export interface Notification {
  id: number;
  type: "like" | "comment" | "friend_request" | "friend_accept";
  post_id: number | null;
  read: boolean;
  created_at: string;
  actor: UserSummary;
}

export type PostsPage = { posts: Post[]; hasMore: boolean };

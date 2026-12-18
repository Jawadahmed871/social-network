# ConnectSphere - Social Network Platform

A full-stack social network with profiles, posts (photos and videos), likes, comments, friend requests,
live updates over **WebSockets (Socket.io)**, notifications and privacy settings.

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Framer Motion, Zod
- **Backend:** Node.js, Express, Socket.io, SQLite (better-sqlite3), JWT, bcrypt, Multer, Zod, Helmet
- No external accounts or services are needed. The database is a local file.

## Run it
```bash
npm install          # installs both the server and the client
npm run dev          # server on http://localhost:4000, app on http://localhost:5173
```
Open **http://localhost:5173**, create two accounts (one normal window, one incognito window) and try
posts, likes, comments and friend requests: the other window updates without a refresh.

### Production style (one server)
```bash
npm run build
npm start            # http://localhost:4000 serves the built app, the API and the WebSocket
```
Set `JWT_SECRET` (see `server/.env.example`) before real use. Data and uploads are stored in `server/data/`.

## Features
| Area | What it does |
|---|---|
| Profiles | Username, display name, bio, avatar, cover, post and friend counts, edit in Settings |
| Posts | Text up to 500 chars, up to 4 images (5 MB each) or 1 video (20 MB), visibility Public / Friends / Only me, edit and delete |
| Likes and comments | One like per user per post, comments up to 300 chars, owner can delete any comment on their post |
| Friends | Send, cancel, accept, decline, unfriend, search people (debounced 300 ms) |
| Real time (WebSocket) | New-posts banner, live like and comment counts, live comments, live friend requests and notifications, online dots (presence), connection status |
| Notifications | Like, comment, friend request, request accepted. Bell badge, dropdown (latest 5), full page, mark read / mark all read, per-type preferences |
| Privacy | Profile visibility, who sees my friends list, who can send requests, default post visibility, online status, change password, delete account |

## How privacy is enforced (on the server, not only in the UI)
- Every query that returns posts uses one SQL rule (`VISIBLE_POST_SQL` in `server/src/privacy.ts`).
  A post that you may not see returns 404, even if you know its id.
- Private profiles return only name and avatar to non-friends and no posts.
- Friends list, friend requests and notification preferences are checked in the route handlers.
- WebSocket events are sent only to the people who may see the post (`postAudience`).

## Security notes
Passwords hashed with bcrypt, JWT login tokens (7 days), rate limits on login and signup, Helmet headers,
zod validation on every input, uploaded files checked by real file signature (not only the name), random
file names, parameterized SQL only, React escapes all user text (no `dangerouslySetInnerHTML`).
Emails are never sent to other users.

## Project structure
```
server/src/
  index.ts          Express app, security middleware, error handler
  realtime.ts       Socket.io server, rooms, presence
  db.ts             SQLite schema (tables, constraints, indexes)
  privacy.ts        Visibility rules and who receives live events
  notifications.ts  Creates notifications and pushes them live
  upload.ts         Multer config and file checks
  validation.ts     Zod schemas
  routes/           auth, users, posts (+comments), friends, notifications
client/src/
  pages/            Auth, Home, Profile, Post, Friends, Notifications, Settings
  components/       PostCard, PostComposer, MediaUploader, MediaGallery, Lightbox, CommentList,
                    FriendButton, ProfileHeader, NotificationBell, PrivacyForm, Navbar, Sidebar, ...
  hooks/            usePosts, useFriends, useRealtime, usePresence, useDebounce
  context/          Auth, Socket, Notification, Toast, Theme
  lib/              api client, validation, utils
```

import { redirect } from 'next/navigation';

/**
 * Legacy consultant "Sessions" (appointments) have been unified into the
 * cross-platform Meetings workspace. Keep this route as a permanent redirect
 * so existing links and bookmarks continue to work.
 */
export default function ConsultantSessionsPage() {
  redirect('/dashboard/consultant/meetings');
}

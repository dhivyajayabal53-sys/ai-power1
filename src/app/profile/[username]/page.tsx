import { AppShell } from "@/components/AppShell";
import { ProfileView } from "@/components/ProfileView";

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return (
    <AppShell>
      <ProfileView username={decodeURIComponent(username)} />
    </AppShell>
  );
}

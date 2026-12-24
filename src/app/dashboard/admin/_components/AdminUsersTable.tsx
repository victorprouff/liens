"use client";

import { togglePremium, toggleAdmin, toggleActive, deleteUser } from "../actions";

type User = {
  id: string;
  username: string;
  email: string;
  displayName: string | null;
  createdAt: Date;
  isActive: boolean;
  isPremium: boolean;
  isAdmin: boolean;
  pageUrl: string;
  /** Signed up but never confirmed the address: the page is not online. */
  awaitsEmail: boolean;
  _count: { links: number; clicks: number };
};

function Badge({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
      active
        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300"
        : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500"
    }`}>
      {label}
    </span>
  );
}

export function AdminUsersTable({ users, currentUserId }: { users: User[]; currentUserId: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
            <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Utilisateur</th>
            <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Email</th>
            <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Inscrit</th>
            <th className="px-4 py-3 text-center font-medium text-gray-500 dark:text-gray-400">Liens</th>
            <th className="px-4 py-3 text-center font-medium text-gray-500 dark:text-gray-400">Clics</th>
            <th className="px-4 py-3 text-center font-medium text-gray-500 dark:text-gray-400">Statuts</th>
            <th className="px-4 py-3 text-right font-medium text-gray-500 dark:text-gray-400">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {users.map((user) => (
            <tr key={user.id} className="bg-white dark:bg-gray-950 hover:bg-gray-50 dark:hover:bg-gray-900/50 transition-colors">
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900 dark:text-gray-100">{user.displayName ?? user.username}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">@{user.username}</p>
              </td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{user.email}</td>
              <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {user.createdAt.toLocaleDateString("fr-FR")}
              </td>
              <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{user._count.links}</td>
              <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-300">{user._count.clicks}</td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <Badge active={user.isPremium} label="Premium" />
                  <Badge active={user.isAdmin} label="Admin" />
                  {!user.isActive && <Badge active={false} label="Inactif" />}
                  {user.awaitsEmail && <Badge active={false} label="Email non confirmé" />}
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-2">
                  {/* No public page for a suspended or unconfirmed account. */}
                  {user.isActive && !user.awaitsEmail && (
                    <a
                      href={user.pageUrl}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Voir la page de @${user.username} (nouvel onglet)`}
                      className="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      Voir la page ↗
                    </a>
                  )}
                  <form action={() => togglePremium(user.id)}>
                    <button
                      type="submit"
                      className="rounded-md px-2.5 py-1 text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      {user.isPremium ? "Retirer Premium" : "Mettre Premium"}
                    </button>
                  </form>
                  {user.id !== currentUserId && (
                    <form action={() => toggleAdmin(user.id)}>
                      <button
                        type="submit"
                        className="rounded-md px-2.5 py-1 text-xs font-medium border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                      >
                        {user.isAdmin ? "Retirer Admin" : "Rendre Admin"}
                      </button>
                    </form>
                  )}
                  {user.id !== currentUserId && (
                    <form action={() => toggleActive(user.id)}>
                      <button
                        type="submit"
                        className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                          user.isActive
                            ? "border-amber-200 dark:border-amber-900 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                            : "border-green-200 dark:border-green-900 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20"
                        }`}
                      >
                        {user.isActive ? "Suspendre" : "Réactiver"}
                      </button>
                    </form>
                  )}
                  {user.id !== currentUserId && (
                    <form
                      action={() => deleteUser(user.id)}
                      onSubmit={(e) => {
                        if (!window.confirm(`Supprimer le compte de @${user.username} ? Cette action est irréversible.`)) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <button
                        type="submit"
                        className="rounded-md px-2.5 py-1 text-xs font-medium border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        Supprimer
                      </button>
                    </form>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

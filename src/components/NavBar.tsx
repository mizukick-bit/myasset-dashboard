import Link from "next/link";

export default function NavBar({ email }: { email?: string }) {
  const links = [
    { href: "/dashboard", label: "資産残高" },
    { href: "/assets", label: "資産管理" },
    { href: "/plans", label: "積立設定" },
  ];
  return (
    <header className="bg-white border-b">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="font-bold text-accent">MyAsset</span>
          <nav className="flex gap-4 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="text-gray-600 hover:text-accent">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {email && <span className="text-gray-400 hidden sm:inline">{email}</span>}
          <form action="/auth/signout" method="post">
            <button className="text-gray-500 hover:text-accent">ログアウト</button>
          </form>
        </div>
      </div>
    </header>
  );
}

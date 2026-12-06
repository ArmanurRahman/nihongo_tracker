import Link from "next/link";
import AccountNav from "@/components/account-nav";

type NavLink = {
  href: string;
  label: string;
};

export default function SiteNav({
  links,
  showAccount = true,
}: {
  links: NavLink[];
  showAccount?: boolean;
}) {
  return (
    <nav className="topbar" aria-label="Main navigation">
      <Link className="brand" href="/" aria-label="Nihongo home">
        <span className="brand-mark">あ</span>
        <span>nihongo<span className="brand-dot">.</span></span>
      </Link>
      <div className="topbar-right">
        <div className="desktop-nav-links">
          {links.map((link) => <Link className="topbar-link" href={link.href} key={link.href}>{link.label}</Link>)}
        </div>
        {showAccount && <AccountNav />}
        <details className="mobile-nav">
          <summary aria-label="Open navigation menu">
            <span className="menu-icon" aria-hidden="true"><i /><i /><i /></span>
            <span>Menu</span>
          </summary>
          <div className="mobile-nav-panel">
            {links.map((link) => <Link className="mobile-nav-link" href={link.href} key={link.href}>{link.label}<span>→</span></Link>)}
          </div>
        </details>
      </div>
    </nav>
  );
}

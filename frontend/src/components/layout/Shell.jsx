import { SiteFooter } from "./SiteFooter";
import { Topbar } from "./Topbar";
import { usePageTitle } from "../../hooks/usePageTitle";
import { RUTE, ke } from "../../lib/rute";

export function Shell({
  active,
  title,
  subtitle,
  breadcrumbs = [],
  bare = false,
  children,
}) {
  usePageTitle(title);

  const crumbs = [{ label: "Beranda", href: ke(RUTE.beranda) }, ...breadcrumbs];
  if (title && crumbs.at(-1)?.label !== title) crumbs.push({ label: title });

  return (
    <div className="app portal-app">
      <div className="shell">
        <Topbar active={active} />
        {!bare && (
          <header className="page-band">
            <div className="page-band-inner">
              <nav aria-label="Remah roti" className="page-breadcrumbs">
                <ol>
                  {crumbs.map((crumb, index) => (
                    <li key={`${crumb.label}-${index}`}>
                      {index === crumbs.length - 1 ? (
                        <span aria-current="page">{crumb.label}</span>
                      ) : (
                        <a href={crumb.href}>{crumb.label}</a>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
          </header>
        )}
        <main className={bare ? "bare-main" : "page-main"}>
          {bare && title && <h1 className="compact-title">{title}</h1>}
          {children}
        </main>
      </div>
      <SiteFooter compact={bare} />
    </div>
  );
}

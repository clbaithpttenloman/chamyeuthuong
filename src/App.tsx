import { Link, Route, Routes } from 'react-router-dom'
import site from './content/site.json'
import { ROUTES } from './routes.ts'
import ProfileWidget from './components/ProfileWidget.tsx'

export default function App() {
  return (
    <>
      <header className="bar">
        <Link to="/">♥ {site.title}</Link>
        <nav className="bar-nav">
          <Link to="/about">Về CLB AI</Link>
          <Link to="/contact">Liên hệ</Link>
          <ProfileWidget />
        </nav>
      </header>
      <main>
        <Routes>
          {ROUTES.map((route) => (
            <Route key={route.path} path={route.path} element={route.element} />
          ))}
        </Routes>
      </main>
      <footer>
        {site.organization} · {site.date}
      </footer>
    </>
  )
}

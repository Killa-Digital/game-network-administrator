'use client'
import { usePathname } from 'next/navigation'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import ChristmasDecor from '@/components/ChristmasDecor'

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const isAuth =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/recuperar-contrasena' ||
    pathname === '/actualizar-contrasena'

  return (
    <>
      {!isAuth && <ChristmasDecor />}
      {!isAuth && <Header />}
      <main className="flex-1 flex flex-col">{children}</main>
      {!isAuth && <Footer />}
    </>
  )
}

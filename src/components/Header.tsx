export function Header() {
  return (
    <header className="header">
      <h1 className="header__title">Tomcat ログビューアー</h1>
      <span className="header__badge">お試し版</span>
      <div className="header__spacer" />
      <span className="header__note">
        ログファイルをアップロードして分析(リアルタイム監視は今後対応予定)
      </span>
    </header>
  )
}

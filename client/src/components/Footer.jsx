function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-sm text-slate-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <p>&copy; {new Date().getFullYear()} CartNova. All rights reserved.</p>
        <p className="text-xs text-slate-400">CartNova E-Commerce Storefront</p>
      </div>
    </footer>
  );
}

export default Footer;

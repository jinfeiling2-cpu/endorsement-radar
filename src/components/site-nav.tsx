import Link from "next/link";

export function SiteNav({ back }: { back?: boolean }) {
  return (
    <nav>
      <Link className="logo" href="/">
        代言价值雷达 <span>ENDORSEMENT RADAR</span>
      </Link>
      {back ? (
        <Link href="/">返回首页</Link>
      ) : (
        <div className="navlinks">
          <Link href="/about">关于与方法</Link>
          <Link href="/submit">提交线索</Link>
          <Link href="/review">待审线索</Link>
          <Link href="/saved">我的收藏</Link>
          <Link href="/collect">一键线索</Link>
        </div>
      )}
    </nav>
  );
}

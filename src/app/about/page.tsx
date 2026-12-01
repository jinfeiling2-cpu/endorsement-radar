import { SiteNav } from "@/components/site-nav";

export default function About() {
  return (
    <main>
      <SiteNav back />
      <div className="prose">
        <p className="kicker">ABOUT / METHOD</p>
        <h1>先核实，再解释价值。</h1>
        <p>代言价值雷达帮助你理解代言相关活动对自己的实际意义：可能是经济优惠、体验、社交、学习或公共价值，也可能伴随时间、交通、隐私和消费压力。</p>
        <h2>我们如何工作</h2>
        <p>每条活动都显示来源、核实状态、最后核实时间、地区和参与条件。价值解释是基于公开信息的分析，不是收益保证。情绪价值不会被换算成金钱。</p>
        <h2>数据边界</h2>
        <p>虚构示例会标成演示数据。另有一小批来自品牌官网或公司新闻稿的体育代言记录，只摘页面写明的事实，并链回原文。页面没写的价格、库存和结束日期会标成未确认。搜索接口和社交平台采集都没有启用。</p>
      </div>
    </main>
  );
}

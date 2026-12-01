export type SourceSite = {
  id: string;
  publisher: string;
  indexes: string[];
  markets: string[];
  kind: "news" | "promotions";
};

export const SOURCE_SITES: SourceSite[] = [
  {
    id: "mcd-hk",
    publisher: "麦当劳香港官网",
    markets: ["香港"],
    kind: "promotions",
    indexes: ["https://www.mcdonalds.com.hk/latest-promotion/", "https://www.mcdonalds.com.hk/promotions/"],
  },
  {
    id: "huawei-hk",
    publisher: "华为香港官网",
    markets: ["香港"],
    kind: "promotions",
    indexes: ["https://consumer.huawei.com/hk/press/"],
  },
  {
    id: "mcd",
    publisher: "麦当劳中国官网",
    markets: ["中国大陆"],
    kind: "news",
    indexes: ["https://www.mcdonalds.com.cn/news/news_list", "https://www.mcdonalds.com.cn/news/sales"],
  },
  {
    id: "nestle",
    publisher: "雀巢中国官网",
    markets: ["中国大陆"],
    kind: "news",
    indexes: ["https://www.nestle.com.cn/media/pressreleases"],
  },
  {
    id: "haier",
    publisher: "海尔官网",
    markets: ["中国大陆"],
    kind: "news",
    indexes: ["https://www.haier.com/about_haier/xinwen/"],
  },
  {
    id: "on",
    publisher: "On 品牌新闻室",
    markets: ["全球"],
    kind: "news",
    indexes: ["https://press.on-running.com/"],
  },
  {
    id: "anta",
    publisher: "安踏官网",
    markets: ["中国大陆"],
    kind: "news",
    indexes: ["https://anta.com/blogs/newsroom", "https://ir.anta.com/sc/news.php"],
  },
];

export function allowedHosts(sites: SourceSite[] = SOURCE_SITES) {
  return [...new Set(sites.flatMap((site) => site.indexes.map((item) => new URL(item).hostname.toLowerCase())))];
}

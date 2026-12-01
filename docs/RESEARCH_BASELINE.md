# Initial Research Baseline

Research snapshot: initial checks on 2026-11-26; retail watchlist expansion on 2026-11-28. This is a starting watchlist, not a complete census of celebrities, brands, endorsements, activities, or allegations.

## Seed coverage

- 131 unique targets: 88 brands, 39 people, and 4 public source/event organizations.
- Region tags overlap: CN 109, HK 87, TW 71, MO 62. Shared-market brands and artists may have multiple tags. These counts describe seed tags, not residence, nationality, or exclusive market rights.
- The retail expansion adds 46 consumer-facing brand targets: 12 quick-service restaurants, 14 tea/coffee chains, 15 apparel/footwear brands, and 5 beauty retailers or brands. These are discovery targets, not evidence that any currently runs a promotion or endorsement campaign.
- 31 source candidates are included. The 20 baseline sources remain disabled pending review. Ten official retail sources passed the original HTTP reachability and robots.txt checks; an eleventh source was added for the Starbucks Hong Kong online store after confirming it is linked from the official Hong Kong site and that its storefront exposes named campaign collections. This added source has not passed the crawler's strict robots.txt body check, so it may still fail at refresh time.
- Initial retail sources cover McDonald's in mainland China and Hong Kong; KFC in Hong Kong; Dicos and Guming in mainland China; GU and Zara in Hong Kong; Gap in Taiwan; Skechers in Hong Kong; Proya in mainland China; and Starbucks' Hong Kong online store. These endpoints do not cover all watchlist markets. HTTP reachability establishes neither editorial quality, event density, nor completeness.
- The other 36 retail targets still need a reachable, confirmed source. Several checked candidates were skipped because the site blocked automated access, returned an error, or disallowed the path (including Pizza Hut, Heytea, ChaPanda, H&M, Sephora, and FILA candidates); no workaround is used.
- Adding source endpoints does not add activity records. This expansion alone does not increase the two existing Macau activity leads; refresh results still require inspection.
- Findings carry their own market tags. Explicit market text in the activity title/context takes priority; otherwise the source's declared market is retained as a source-based inference. Filters no longer inherit every market listed on the associated brand. Generic navigation titles such as "最新優惠" are discarded, while named seasonal collection slugs can be retained as undated leads.
- Two activity leads are included: the Macao SAR Government Portal says Light up Macao 2026 commences on 2026-12-05, with no end date stated in the checked excerpt. A second official report says hush! Beach Concerts x Urban Sports Wellfest concluded successfully, but the checked excerpt does not establish event dates; it remains undated and is not classified as recently ended.
- One achievement lead is included: a US Open official article reports Zheng Qinwen won the Paris 2024 women's singles tennis gold medal. The page returned HTTP 200 but its article body did not render as static text in this environment; the record stays attributed to the official page.

## Live source checks

Checked with ordinary HTTPS GET requests on 2026-11-26:

- Huawei News, TCL News, Lenovo StoryHub, Alibaba Group News, Acer Newsroom, ASUS Newsroom, HSBC News and Views, Macao SAR Government Portal, Macao Tourism, Taiwan Tourism Administration, Taiwan News, Hong Kong Public Libraries, Hong Kong Economic Times, CCTV Sports, WTA Zheng Qinwen profile, and the US Open article returned HTTP 200.
- `www.gov.mo/en/news/` contains the current Light up Macao 2026 announcement. The direct announcement is `https://www.gov.mo/en/news/414307/`.
- The Huawei annual reports page returned HTTP 200 and exposes its annual reports section.
- `discoverhongkong.com` and TSMC returned HTTP 403 in this network. Reuters returned HTTP 401. These are not treated as failed publishers globally, but no content from them is imported by this baseline.
- Robots rules were readable and allowed the checked paths for the main candidate publishers, including Huawei, TCL, Lenovo, Acer, ASUS, HSBC, gov.mo, HKPL, CCTV Sports, and WTA. The Macao Tourism robots file was unavailable, so that candidate should remain disabled unless reviewed.

## One-off news discovery checks

Public news search surfaced current Macau Light up Macao coverage, a Hong Kong WinterFest announcement, Zheng Qinwen's Paris 2024 achievement, and 2026 tournament coverage for Zheng Qinwen and Eileen Gu. Search also surfaced a Reuters report about a Canadian corporate watchdog probe into allegations involving Nike and forced labour. That item is an allegation about an investigation, not a finding that the allegation is true; the Reuters page returned HTTP 401 here, so it was not imported. Search coverage of a sports body's apology after a "karma" comment about Eileen Gu was also rejected as a negative label about Gu: it reports a third party's comment and apology, not misconduct by the athlete.

Search feed endpoints are not placed in the app source list. Google News robots.txt disallows crawling its search paths. The app continues to use directly confirmed publisher pages and the user's AI handoff for source discovery.

## Dossier and reputational use

Only a source-attributed achievement is preloaded. No rumours or allegations are stored in the seed. For a concern to be imported later, require a named publisher, accessible original article, publication date where available, exact distinction between allegation and established fact, and any response or correction. Empty search results are not evidence that no concerns exist.

- The official report https://www.gov.mo/en/news/414325/ says hush! Beach Concerts x Urban Sports Wellfest concluded successfully. Its checked excerpt does not establish dates, so the record is retained as an undated lead rather than a recent-event claim.

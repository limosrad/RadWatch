
async function search() {
  let f = current();
  if (!f) return;

  captureCriteria();
  persist();

  if (!f.journals.length) {
    showStatus("Select at least one journal before searching.", true);
    return;
  }

  $("searchBtn").disabled = true;
  $("searchBtn").textContent = "Searching…";
  showStatus("Searching PubMed for matching records…");

  try {
    const [start, end] = dateBounds(f);

    const journalQuery = f.journals.map(id => {
      const j = allJournals().find(x => x.issn === id);
      return j ? j.journalTerm : `"${id}"[ta]`;
    }).join(" OR ");

    const baseQuery =
      `(${journalQuery}) AND ("${start}"[Date - Publication] : "${end}"[Date - Publication])`;


    // Category-specific PubMed searches.
    // When multiple categories are selected, their searches are combined
    // with OR so that an article can match any selected category.

    const categoryQueries = {
      "Narrative Review": `(
        "Review"[Publication Type]
        OR narrative review[Title/Abstract]
        OR "state of the art review"[Title/Abstract]
      )`,

      "Systematic Review / Meta-analysis": `(
        "Systematic Review"[Publication Type]
        OR "Meta-Analysis"[Publication Type]
        OR systematic review[Title/Abstract]
        OR meta-analysis[Title/Abstract]
        OR meta-analysis[Title/Abstract]
      )`,

      "Society Guidelines": `(
        "Guideline"[Publication Type]
        OR "Practice Guideline"[Publication Type]
        OR "Consensus Statement"[Publication Type]
        OR "Consensus Development Conference"[Publication Type]
        OR guideline[Title/Abstract]
        OR guidelines[Title/Abstract]
        OR consensus[Title/Abstract]
        OR Delphi[Title/Abstract]
        OR "practice recommendation"[Title/Abstract]
        OR "practice recommendations"[Title/Abstract]
        OR "position statement"[Title/Abstract]
        OR "appropriateness criteria"[Title/Abstract]
        OR "expert consensus"[Title/Abstract]
        OR "consensus recommendations"[Title/Abstract]
        OR "reporting and data system"[Title/Abstract]
        OR "reporting system"[Title/Abstract]
        OR "structured reporting"[Title/Abstract]
        OR "standardized reporting"[Title/Abstract]
        OR "standardised reporting"[Title/Abstract]
        OR "standard lexicon"[Title/Abstract]
        OR RADS[Title/Abstract]
      )`,

      "Randomized Controlled Trial": `(
        "Randomized Controlled Trial"[Publication Type]
        OR "Controlled Clinical Trial"[Publication Type]
        OR (
          (randomized[Title/Abstract] OR randomised[Title/Abstract])
          AND
          (trial[Title/Abstract] OR controlled[Title/Abstract])
        )
      )`,

      "Original Research": `(
        "Clinical Trial"[Publication Type]
        OR "Controlled Clinical Trial"[Publication Type]
        OR "Observational Study"[Publication Type]
        OR "Comparative Study"[Publication Type]
        OR "Evaluation Study"[Publication Type]
        OR "Validation Study"[Publication Type]
        OR "Multicenter Study"[Publication Type]
        OR "Pragmatic Clinical Trial"[Publication Type]
        OR "Clinical Study"[Publication Type]
      )`,

      "Case Report / Case Series": `(
        "Case Reports"[Publication Type]
        OR "case report"[Title/Abstract]
        OR "case series"[Title/Abstract]
      )`,

      "Editorial / Commentary": `(
        "Editorial"[Publication Type]
        OR "Comment"[Publication Type]
        OR editorial[Title/Abstract]
        OR commentary[Title/Abstract]
        OR viewpoint[Title/Abstract]
        OR perspective[Title/Abstract]
      )`,

      "Unclassified / No Abstract": `(
        "Journal Article"[Publication Type]
      )`
    };

    const selectedCategoryQueries = f.types
      .map(type => categoryQueries[type])
      .filter(Boolean);

    // Original Research is an umbrella category that includes RCTs.
    // Include the RCT search when Original Research is selected.
    if (
      f.types.includes("Original Research") &&
      !f.types.includes("Randomized Controlled Trial")
    ) {
      selectedCategoryQueries.push(
        categoryQueries["Randomized Controlled Trial"]
      );
    }

    const categoryQuery = selectedCategoryQueries.length
      ? `(${selectedCategoryQueries.join(" OR ")})`
      : "";

    const categorySearch = selectedCategoryQueries.length > 0;

    const q = categorySearch
      ? `${baseQuery} AND ${categoryQuery}`
      : baseQuery;

    // Retrieve up to 1,000 candidate records for category searches.
    // The display limit is applied after classification.
    const retrievalLimit = 1000;

    console.log("Selected journal IDs:", f.journals);
    console.log("Generated journal query:", journalQuery);
    console.log("Selected article categories:", f.types);
    console.log("Category-specific query:", categoryQuery);
    console.log("Full PubMed query:", q);
    console.log(
      "Search mode:",
      categorySearch
        ? "Universal targeted category retrieval"
        : "Standard journal/date retrieval"
    );
    console.log("Candidate retrieval limit:", retrievalLimit);


    const es = await fetch(
      "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          db: "pubmed",
          retmode: "json",
          retmax: String(retrievalLimit),
          sort: "date",
          term: q
        })
      }
    );


    if (!es.ok) {
      throw Error("PubMed search request failed (" + es.status + ").");
    }


    const ej = await es.json();
    const ids = ej.esearchresult.idlist || [];
    const totalCount = Number(ej.esearchresult.count || 0);

    console.log("PubMed total matching records:", totalCount);
    console.log("PubMed query translation:", ej.esearchresult.querytranslation);
    console.log("PubMed candidate IDs:", ids.length, ids);

    // If PubMed finds more than 1,000 records, let the user
    // continue the full search on PubMed or cancel.
    if (totalCount > 1000) {
      const pubmedUrl =
        "https://pubmed.ncbi.nlm.nih.gov/?term=" +
        encodeURIComponent(q);

      const continueOnPubMed = window.confirm(
        `PubMed found ${totalCount.toLocaleString()} matching records.\n\n` +
        `RadWatch can retrieve only the first 1,000 candidates for classification.\n\n` +
        `To access the complete search, continue on PubMed.\n\n` +
        `SEARCH STRING:\n${q}\n\n` +
        `Press OK to continue on PubMed.\n` +
        `Press Cancel to stop this search and narrow your criteria.`
      );

      if (continueOnPubMed) {
        window.open(pubmedUrl, "_blank", "noopener");
      }

      showStatus(
        continueOnPubMed
          ? "Opened the complete search in PubMed. You can narrow your criteria and search again in RadWatch."
          : "Search cancelled. Narrow your criteria and try again."
      );

      return;
    }

    if (!ids.length) {
      articles = [];
      currentPage = 1;
      showStatus("No PubMed records matched these criteria. Try a longer date range or more journals.");
      renderArticles();
      return;
    }

    // Fetch summaries and abstracts in batches to avoid oversized requests.
    const summaryResult = {};
    const absMap = {};

    for (let i = 0; i < ids.length; i += 200) {
      const batch = ids.slice(i, i + 200);
      const idString = batch.join(",");

      const sum = await fetch(
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=" +
        idString
      );

      if (!sum.ok) {
        throw Error("PubMed summary request failed (" + sum.status + ").");
      }

      const sj = await sum.json();
      Object.assign(summaryResult, sj.result || {});

      const abs = await fetch(
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=" +
        idString
      );

      if (!abs.ok) {
        throw Error("PubMed abstract request failed (" + abs.status + ").");
      }

      const xmlText = await abs.text();
      const xml = new DOMParser().parseFromString(xmlText, "text/xml");

      [...xml.querySelectorAll("PubmedArticle")].forEach(node => {
        const id = node.querySelector("PMID")?.textContent;

        const chunks = [
          ...node.querySelectorAll("Abstract AbstractText")
        ].map(n => {
          const label = n.getAttribute("Label");
          return (label ? label + ": " : "") + n.textContent;
        }).join(" ");

        const pubtypes = [
          ...node.querySelectorAll("PublicationTypeList PublicationType")
        ].map(n => n.textContent);

        const pmcId = node.querySelector('ArticleId[IdType="pmc"]')?.textContent || "";

        absMap[id] = {
          abstract: chunks,
          pubtypes,
          pmcId
        };
      });
    }

    articles = ids.map(id => {
      const x = summaryResult[id] || {};
      const a = absMap[id] || {};

      const journal = x.fulljournalname || x.source || "";
      const doi = (x.articleids || [])
        .find(z => z.idtype === "doi")?.value || "";

      const title = (x.title || "").replace(/\.$/, "");

      const art = {
        id,
        title,
        journal,
        date: x.pubdate || "",
        authors: (x.authors || [])
          .slice(0, 5)
          .map(z => z.name)
          .join(", "),
        abstract: a.abstract || "",
        pubtypes: a.pubtypes || [],
        pmcId: a.pmcId || "",
        isOpenAccess: null,
        doi,
        url: "https://pubmed.ncbi.nlm.nih.gov/" + id + "/"
      };

      art.category = classify(art);
      return art;
    });

    // Enrich records with Europe PMC's open-access flag. If the service is
    // unavailable, retain null (unknown) rather than incorrectly claiming
    // that an article is not open access.
    if (state.openAccessLookup === true) {
      try {
        await enrichOpenAccess(articles);
      } catch (accessError) {
        console.warn("Open-access status lookup unavailable:", accessError);
      }
    } else {
      console.info("Europe PMC open-access lookup skipped (disabled in search criteria).");
    }

    // Optionally exclude records positively identified as not open access.
    // Unknown/null records are deliberately retained to avoid false exclusions.
    if (state.openAccessLookup === true && state.excludePaidArticles === true) {
      const beforeAccessFilter = articles.length;
      articles = articles.filter(article => article.isOpenAccess !== false);
      console.info(
        `Exclude paid articles: excluded ${beforeAccessFilter - articles.length} known non-open-access records; retained open-access and unknown records.`
      );
    }

    // Apply the selected article categories after classification.
    if (f.types.length) {
      articles = articles.filter(a =>
        f.types.includes(a.category) ||
        (
          f.types.includes("Original Research") &&
          a.category === "Randomized Controlled Trial"
        )
      );
    }

    // Keep the user's chosen display limit after broad candidate retrieval.
    articles = articles.slice(0, Math.min(1000, Math.max(1, Number(f.limit) || 50)));
    currentPage = 1;

    if (f.sort === "cites") {
      await sortByCitations();
    }

    console.log("Classified articles:", articles.length);
    console.table(articles.map(a => ({
      PMID: a.id,
      Category: a.category,
      Journal: a.journal,
      Title: a.title
    })));

    showStatus(
      `Retrieved ${articles.length} matching articles from PubMed. Abstracts may be unavailable for some records.`
    );

    $("updatedAt").textContent = "Updated " + new Date().toLocaleString();

    $("resultSummary").textContent =
      articles.length + " articles · " +
      (f.sort === "cites" ? "citation count" : "publication date");

    renderArticles();

  } catch (e) {
    showStatus(
      "Could not retrieve articles: " + e.message +
      ". Check your internet connection and try again.",
      true
    );
  } finally {
    $("searchBtn").disabled = false;
    $("searchBtn").textContent = "Search PubMed ↗";
  }
}


async function enrichOpenAccess(records) {
  if (!records.length) return;

  const ids = records.map(article => String(article.id)).filter(Boolean);
  const batchSize = 25;
  let matched = 0;
  let failedBatches = 0;

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const query = batch.map(id => `EXT_ID:${id}`).join(" OR ");
    const endpoint = "https://www.ebi.ac.uk/europepmc/webservices/rest/searchPOST";
    const body = new URLSearchParams({
      query,
      format: "json",
      pageSize: String(batch.length),
      resultType: "core"
    });

    let data = null;
    let lastError = null;

    // Retry transient service failures. Form-urlencoded POST avoids the very
    // long GET URLs that previously produced HTTP 500/CORS failures.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "Accept": "application/json"
          },
          body: body.toString()
        });

        if (!response.ok) {
          throw new Error(`Europe PMC returned HTTP ${response.status}`);
        }

        data = await response.json();
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
        }
      }
    }

    if (!data) {
      // Do not abort the PubMed search because the optional OA lookup failed.
      failedBatches++;
      console.warn(
        `Europe PMC open-access lookup failed for batch ${Math.floor(i / batchSize) + 1}; status will remain Unknown.`,
        lastError
      );
      continue;
    }

    const results = data.resultList?.result || [];
    const accessById = new Map(results
      .filter(item => item.pmid)
      .map(item => [
        String(item.pmid),
        String(item.isOpenAccess || "").toUpperCase() === "Y"
      ]));

    records.forEach(article => {
      const id = String(article.id);
      if (batch.includes(id) && accessById.has(id)) {
        article.isOpenAccess = accessById.get(id);
        matched++;
      }
    });
  }

  console.info(
    `Europe PMC open-access metadata matched ${matched} of ${ids.length} PubMed records.`
  );
  return { total: ids.length, matched, failedBatches };
}

async function sortByCitations() {
  try {
    for (let i = 0; i < articles.length; i += 25) {
      const batch = articles.slice(i, i + 25);

      const ids = batch.map(a =>
        a.doi
          ? `https://doi.org/${a.doi}`
          : `https://pubmed.ncbi.nlm.nih.gov/${a.id}/`
      );

      const url =
        "https://api.openalex.org/works?filter=" +
        encodeURIComponent("locations.landing_page_url:" + ids.join("|")) +
        "&per-page=25";

      const r = await fetch(url);
      if (!r.ok) continue;

      const j = await r.json();

      j.results?.forEach(w => {
        const a = articles.find(x =>
          x.doi && w.doi?.endsWith(x.doi)
        );

        if (a) a.citations = w.cited_by_count || 0;
      });
    }

    articles.sort(
      (a, b) => (b.citations || 0) - (a.citations || 0)
    );

  } catch (e) {
    articles.sort(
      (a, b) => (b.citations || 0) - (a.citations || 0)
    );
  }
}

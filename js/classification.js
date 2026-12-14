
/*
 * RadWatch article classification.
 *
 * Uses PubMed publication types first, then title/abstract evidence.
 * Society Guidelines includes formal consensus documents and
 * society-endorsed reporting frameworks such as RADS.
 */

function classify(article) {
  const publicationTypes = (article.pubtypes || [])
    .map(value =>
      String(value).toLowerCase().replace(/[–—]/g, "-").trim()
    );

  const title = String(article.title || "").toLowerCase();
  const abstract = String(article.abstract || "").toLowerCase();
  const text = `${title} ${abstract}`;

  const hasType = (...patterns) =>
    patterns.some(pattern =>
      publicationTypes.some(type => pattern.test(type))
    );

  // Corrections and retractions.
  if (hasType(
    /^published erratum$/,
    /^retraction of publication/,
    /^retracted publication$/,
    /^expression of concern$/
  )) {
    return "Other / Unclassified";
  }

  // Systematic reviews and meta-analyses.
  if (
    hasType(/\bsystematic review\b/, /\bmeta-analysis\b/) ||
    /\bsystematic review\b/.test(title) ||
    /\bmeta[- ]analysis\b/.test(title) ||
    (
      /\bsystematic review\b/.test(text) &&
      /\bmeta[- ]analysis\b/.test(text)
    )
  ) {
    return "Systematic Review / Meta-analysis";
  }

  // Identify primary research before looking for guideline-related words.
  // This prevents studies evaluating guideline adherence or performance
  // from being classified as guidelines.
  const hasMethods =
    /\b(methods|materials and methods|patients and methods|study design)\b/
      .test(abstract);

  const hasResults =
    /\b(results|findings)\b/.test(abstract);

  const hasPrimaryStudySignal =
    /\b(we enrolled|we included|we evaluated|we investigated|participants were|patients were|subjects were|retrospective study|prospective study|this study included|this study aimed|multicentre study|multicenter study|registry study|patients were analyzed|patients were analysed)\b/
      .test(abstract);

  const describesPrimaryResearch =
    hasMethods && hasResults && hasPrimaryStudySignal;


  // Randomized controlled trials.
  // Require explicit RCT indexing or convincing evidence of
  // random allocation to an intervention.

  const titleSuggestsDifferentArticleType =
    /\b(systematic review|meta-analysis|narrative review|scoping review|literature review|editorial|commentary|guideline|consensus statement|study protocol|trial protocol)\b/
      .test(title);

  const explicitRCTType = hasType(
    /^randomized controlled trial$/,
    /^randomised controlled trial$/,
    /^controlled clinical trial$/
  );

  const mentionsRandomAllocation =
    /\b(randomi[sz]ed|randomi[sz]ation|randomly assigned|random allocation)\b/
      .test(text);

  const describesAllocationToIntervention =
    /\b(randomi[sz]ed to|randomly assigned to|randomised to|allocated to|allocation to|randomization to|randomisation to|treatment arms?|study arms?|intervention groups?)\b/
      .test(text);

  const hasRCTEvidence =
    explicitRCTType ||
    (
      mentionsRandomAllocation &&
      describesAllocationToIntervention
    );

  if (
    hasRCTEvidence &&
    !titleSuggestsDifferentArticleType
  ) {
    return "Randomized Controlled Trial";
  }

  // A completed primary study takes precedence over title mentions of
  // guidelines, recommendations or consensus.
  if (describesPrimaryResearch) {
    return "Original Research";
  }

  // Explicit PubMed guideline and consensus publication types.
  const explicitGuidelineType = hasType(
    /^guideline$/,
    /^practice guideline$/,
    /^consensus statement$/,
    /consensus development conference/
  );

  // Detect research about guidelines rather than the guidelines themselves.
  const guidelineResearch =
    /\b(guideline|guidelines|recommendation|recommendations)\b.{0,70}\b(adherence|compliance|implementation|utilization|utilisation|awareness|knowledge|practice patterns|concordance|predictive accuracy|performance|validation|outcomes|association|retrospective evaluation|prospective evaluation)\b/
      .test(title) ||
    /\b(adherence|compliance|implementation|utilization|utilisation|awareness|knowledge|practice patterns|concordance)\b.{0,70}\b(guideline|guidelines|recommendation|recommendations)\b/
      .test(title);

  // Formal consensus documents.
  const formalConsensusTitle =
    /\b(consensus statement|delphi consensus|interdisciplinary consensus|expert consensus|multidisciplinary consensus|consensus recommendations)\b/
      .test(title);

  // Formal society or working-group practice recommendations.
  const formalPracticeRecommendationsTitle =
    /\bpractice recommendations?\b/.test(title) &&
    /\b(society|college|association|federation|academy|committee|working group|esr essentials|acr|snmmi|eanm|esur|esnr)\b/
      .test(title);

  // Explicit guideline titles, excluding research papers about guidelines.
  const explicitGuidelineTitle =
    /\b(guideline|guidelines)\b/.test(title) &&
    !guidelineResearch;

  const appropriatenessCriteriaTitle =
    /\b(appropriateness criteria|appropriate use criteria)\b/
      .test(title);

  // Society-endorsed reporting frameworks, including RADS systems.
  // Require reporting-system/standardization language as supporting evidence.
  const radSFrameworkTitle =
    (
      /\b[a-z]{2,8}-rads\b/i.test(title) ||
      /\breporting and data systems?\b/i.test(title)
    ) &&
    /\b(standardized reporting|standardised reporting|structured reporting|standard lexicon|reporting system|framework)\b/
      .test(text);

  if (
    explicitGuidelineType ||
    (
      !guidelineResearch &&
      (
        formalConsensusTitle ||
        formalPracticeRecommendationsTitle ||
        explicitGuidelineTitle ||
        appropriatenessCriteriaTitle ||
        radSFrameworkTitle
      )
    )
  ) {
    return "Society Guidelines";
  }

  // Case reports and case series.
  if (
    hasType(/^case reports?$/) ||
    /\bcase report\b|\bcase series\b|^case\s+#?\d+\b|\bcase of\b/
      .test(title)
  ) {
    return "Case Report / Case Series";
  }

  // Editorials and commentary.
  if (
    hasType(/^editorial$/, /^comment$/) ||
    /\beditorial\b|\bcommentary\b|\bviewpoint\b|\bperspective\b/
      .test(title)
  ) {
    return "Editorial / Commentary";
  }

  // Narrative reviews.
  if (
    hasType(/^review$/) ||
    /\bnarrative review\b|\bstate[- ]of[- ]the[- ]art review\b/
      .test(title)
  ) {
    return "Narrative Review";
  }

  // Other recognized primary-research publication types.
  if (
    hasType(
      /^clinical trial$/,
      /\bclinical trial, phase\b/,
      /\bcontrolled clinical trial\b/,
      /\bobservational study\b/,
      /\bcomparative study\b/,
      /\bevaluation study\b/,
      /\bvalidation study\b/,
      /\bmulticenter study\b/,
      /\bpragmatic clinical trial\b/
    )
  ) {
    return "Original Research";
  }

  return "Other / Unclassified";
}


function dateBounds(folder) {
  const end = folder.range === "custom"
    ? (folder.to || new Date().toISOString().slice(0, 10))
    : new Date().toISOString().slice(0, 10);

  const start = folder.range === "custom"
    ? (folder.from || "1900-01-01")
    : new Date(
        Date.now() - Number(folder.range) * 86400000
      ).toISOString().slice(0, 10);

  return [
    start.replaceAll("-", "/"),
    end.replaceAll("-", "/")
  ];
}

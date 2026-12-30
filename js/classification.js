
/*
 * RadWatch article classification.
 *
 * Uses PubMed publication types first, then title/abstract evidence.
 * Society Guidelines includes formal consensus documents and
 * society-endorsed reporting frameworks such as RADS.
 */

function classify(article) {
  const UNCLASSIFIED = "Unclassified / No Abstract";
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

  // PubMed publication types take precedence over text cues.
  if (hasType(
    /^published erratum$/,
    /^retraction of publication/,
    /^retracted publication$/,
    /^expression of concern$/
  )) {
    return UNCLASSIFIED;
  }

  if (hasType(/\bsystematic review\b/, /\bmeta-analysis\b/)) {
    return "Systematic Review / Meta-analysis";
  }

  if (hasType(/^randomized controlled trial$/, /^randomised controlled trial$/, /^controlled clinical trial$/)) {
    return "Randomized Controlled Trial";
  }

  if (hasType(/^guideline$/, /^practice guideline$/, /^consensus statement$/, /consensus development conference/)) {
    return "Society Guidelines";
  }

  if (hasType(/^case reports?$/)) {
    return "Case Report / Case Series";
  }

  if (hasType(/^editorial$/, /^comment$/, /^letter$/)) {
    return "Editorial / Commentary";
  }

  const nonNarrativeReview = /\b(scoping|umbrella|rapid|integrative|realist|mapping|living|bibliometric)\s+(?:literature\s+)?review\b/i;
  if (nonNarrativeReview.test(title) ||
      /\b(?:conducted|performed|undertook)\s+(?:a|an)\s+(scoping|umbrella|rapid|integrative|realist|mapping|living|bibliometric)\s+(?:literature\s+)?review\b/i.test(abstract)) {
    return "Systematic Review / Meta-analysis";
  }

  if (hasType(/^review$/)) {
    return "Narrative Review";
  }

  if (hasType(
    /^clinical trial$/,
    /\bclinical trial, phase\b/,
    /\bobservational study\b/,
    /\bcomparative study\b/,
    /\bevaluation study\b/,
    /\bvalidation study\b/,
    /\bmulticenter study\b/,
    /\bpragmatic clinical trial\b/,
    /\bclinical study\b/
  )) {
    return "Original Research";
  }

  const nonInformativeTypes = new Set(["journal article", "english abstract"]);
  if (publicationTypes.some(type =>
    !nonInformativeTypes.has(type) && !/^research support,/.test(type)
  )) {
    return UNCLASSIFIED;
  }

  // Only after checking informative PubMed types, use article text.
  const hasMethods = /\b(methods|materials and methods|patients and methods|study design)\b/.test(abstract);
  const hasResults = /\b(results|findings)\b/.test(abstract);
  const hasPrimaryStudySignal =
    /\b(we enrolled|we included|we evaluated|we investigated|participants were|patients were|subjects were|retrospective study|prospective study|this study included|this study aimed|multicentre study|multicenter study|registry study|patients were analyzed|patients were analysed)\b/
      .test(abstract);
  const describesPrimaryResearch = hasMethods && hasResults && hasPrimaryStudySignal;

  const mentionsRandomAllocation = /\b(randomi[sz]ed|randomi[sz]ation|randomly assigned|random allocation)\b/.test(text);
  const describesAllocationToIntervention = /\b(randomi[sz]ed to|randomly assigned to|randomised to|allocated to|allocation to|randomization to|randomisation to|treatment arms?|study arms?|intervention groups?)\b/.test(text);
  if (mentionsRandomAllocation && describesAllocationToIntervention) {
    return "Randomized Controlled Trial";
  }

  const guidanceIssuer = /\b(multisociety|society|college|association|federation|academy|committee|working group|task force|expert panel|esr essentials|acr|snmmi|eanm|esur|esnr|sir|sar|scct|rsna|enets)\b/.test(text);
  const researchTitle =
    /\b(multicenter|multicentre|prospective|retrospective|cross[- ]sectional|cohort)\s+(?:observational\s+)?study\b/.test(title) ||
    /\b\d+[- ](?:year|month|week|day)\s+study\b/.test(title) ||
    /\b(study|analysis|evaluation|assessment|validation|survey|audit|comparison|comparative|associations?|effect|outcomes?|performance|diagnostic accuracy|diagnostic performance|imaging practices|quantif\w*|quantitative|role of|differentiation|differentiating|discrimination|diagnosis|predict\w*|risk stratification|stratification|phenotyping|longitudinal changes|applications of|histopathologic correlation|prevalence|incidence|trends|prognostic|variability|productivity|first outpatient results|detection|clinical errors|model|benchmark|imaging features|correlation|changes|prior authorization|overturn|biopsy decisions)\b/
      .test(title) ||
    /\bimpact\b.{0,60}\bon\b/.test(title);
  const researchAbstract =
    /\b(multicenter|multicentre|prospective|retrospective|cross[- ]sectional|cohort)\s+(?:observational\s+)?study\b/.test(abstract) ||
    /\b(study|analysis|evaluation|assessment|validation|survey|audit|comparison|association|impact.{0,60}\bon\b|diagnostic performance|quantification|prediction|outcomes?)\b/.test(abstract);

  const guidanceDiscussion =
    /\b(guideline|guidelines|framework)\b.{0,80}\b(gap|must|should|requires?|required|followed|debate|remaining questions?)\b/.test(title);
  const formalGuidance =
    /\b(guideline|guidelines|consensus statement|position statement|policy statement|appropriateness criteria|appropriate use criteria)\b/.test(text) ||
    (guidanceIssuer && /\b(framework|practical guide|practice parameter|recommendations?|guidance)\b/.test(text)) ||
    (guidanceIssuer && (
      /\b[a-z]{2,8}-rads\b/.test(title) ||
      /\b(reporting and data system|structured reporting|standardized reporting|standardised reporting|standard lexicon)\b/.test(text)
    ));
  const studyDesignTitle =
    /\b(multicenter|multicentre|prospective|retrospective|cross[- ]sectional|cohort)\s+(?:observational\s+)?study\b/.test(title) ||
    /\b\d+[- ](?:year|month|week|day)\s+study\b/.test(title);
  const clinicalManagementGuidance =
    /\b(management|clinical|practice)\s+guidelines?\b|\bguidelines?\s+for\s+(patients|imaging|management|practice)\b/.test(title);
  if (formalGuidance && (guidanceIssuer || clinicalManagementGuidance) && !guidanceDiscussion && !studyDesignTitle) {
    return "Society Guidelines";
  }
  if (/\b(multisociety guideline|guidelines? must be followed|guideline gap)\b/.test(title)) {
    return "Editorial / Commentary";
  }

  if (
    /\b(scoping|umbrella|rapid|integrative|realist|mapping|living|bibliometric)\s+(?:literature\s+)?review\b/.test(title) ||
    /\b(systematic review|meta[- ]analysis)\b/.test(text)
  ) {
    return "Systematic Review / Meta-analysis";
  }

  if (/\b(educational review|narrative review|non[- ]systematic review|nonsystematic review|state[- ]of[- ]the[- ]art review|pictorial review|comprehensive review)\b/.test(text)) {
    return "Narrative Review";
  }
  if (/\btips and tricks\b/.test(title)) {
    return "Narrative Review";
  }

  if (/\b(reply to|letter to the editor|editorial|commentary|viewpoint|perspective|reflections?|counterpoint|point[-: ]|debate|future directions|a case for|conversation with|comments and reflections|best of ajr|lessons from|lessons to be learned|the future of|before the scan|the need for|is not an option|maybe .{0,50}not extinct|evaluating the impact|optimizing human|structured mri reporting|new frontier|clinical readiness|two clinical scenarios|responsibility|jury remains out|operationalizing|radiologist's clinical role|cost sharing|supporting the shift|not see|bureaucracy|financial freedom|crossing borders|applying behavioral science|performing follow-up imaging|importance of controlling|using artificial intelligence to build|what to tell patients|no extra scan|embracing artificial intelligence|prognostic biomarkers|opportunistic screening|confidence to uncertainty)\b/.test(title) ||
      /^response to\b/.test(title) ||
      /\b(what is|what does|what can|what changes|how to|should i|why should|who will|when good|invisible in plain sight|negotiating the career|should we)\b/.test(title) ||
      /^the role of\b/.test(title) ||
      (/^beyond\b/.test(title) && !researchTitle) ||
      /^managing\b/.test(title) ||
      /^accelerating\b/.test(title) ||
      /\bbi-rads v\d{4}\b/.test(title) ||
      /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}:/i.test(title) ||
      (/\?$/.test(title) && !researchTitle)) {
    return "Editorial / Commentary";
  }

  if (/\b(practical guide|visual guide|quick guide|expert perspective|tips and tricks|pitfalls|practical.{0,30}approach|real[- ]world.{0,80}challenges|determinants and implications|anecdotal|anecdotic|advice for|bone tumou?rs?.{0,80}beyond|screening.{0,60}evidence)\b/.test(title)) {
    return "Narrative Review";
  }

  if (describesPrimaryResearch || researchTitle || researchAbstract) {
    return "Original Research";
  }

  return UNCLASSIFIED;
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

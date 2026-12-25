export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildContentHpf(params: {
  title: string;
  creator: string;
  createdIso: string;
}): string {
  const title = escapeXml(params.title);
  const creator = escapeXml(params.creator);
  const createdIso = escapeXml(params.createdIso);

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<opf:package xmlns:ha="http://www.hancom.co.kr/schema/2011/app"
  xmlns:hp="http://www.hancom.co.kr/schema/2011/paragraph"
  xmlns:hp10="http://www.hancom.co.kr/schema/2016/paragraph"
  xmlns:hs="http://www.hancom.co.kr/schema/2011/section"
  xmlns:hc="http://www.hancom.co.kr/schema/2011/core"
  xmlns:hh="http://www.hancom.co.kr/schema/2011/head"
  xmlns:hhs="http://www.hancom.co.kr/schema/2011/history"
  xmlns:hm="http://www.hancom.co.kr/schema/2011/master-page"
  xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:opf="http://www.idpf.org/2007/opf/"
  version="" unique-identifier="" id="">
  <opf:metadata>
    <opf:title>${title}</opf:title>
    <opf:language>ko</opf:language>
    <opf:meta name="creator" content="text">${creator}</opf:meta>
    <opf:meta name="CreatedDate" content="text">${createdIso}</opf:meta>
    <opf:meta name="ModifiedDate" content="text">${createdIso}</opf:meta>
  </opf:metadata>
  <opf:manifest>
    <opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>
    <opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>
  </opf:manifest>
  <opf:spine>
    <opf:itemref idref="header" linear="yes"/>
    <opf:itemref idref="section0" linear="yes"/>
  </opf:spine>
</opf:package>`;
}

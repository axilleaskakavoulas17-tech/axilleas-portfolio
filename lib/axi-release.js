// Read-only owner diagnostics: never return secrets, tokens or credential values.
const modules=[
 ['projects','AXI_DYNAMIC_ENABLED','AXI_CMS_PUBLISH_ENABLED'],
 ['pages','AXI_PAGES_ENABLED','AXI_PAGES_PUBLISH_ENABLED'],
 ['appearance','AXI_APPEARANCE_ENABLED','AXI_APPEARANCE_PUBLISH_ENABLED'],
 ['layout','AXI_LAYOUT_ENABLED','AXI_LAYOUT_PUBLISH_ENABLED'],
 ['builder','AXI_BUILDER_ENABLED','AXI_BUILDER_PUBLISH_ENABLED'],
 ['navigation','AXI_NAVIGATION_ENABLED','AXI_NAVIGATION_PUBLISH_ENABLED']
];
const tables=['published_projects','draft_projects','axi_owner_credential','axi_owner_session','axi_owner_challenge','axi_owner_rate','axi_cms_activity','axi_cms_stepup','axi_page_content','axi_appearance','axi_layout','axi_builder','axi_navigation','axi_media','axi_versions','axi_analytics_daily'];
export async function releaseStatus(env){
 const admin=env.AXI_ADMIN_ENABLED==='1',enrollmentOpen=!!env.AXI_ENROLLMENT_SECRET,writing=admin&&env.AXI_CMS_WRITE_ENABLED==='1'&&!enrollmentOpen;
 const schema=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
 const found=new Set(schema.results.map(r=>r.name)),missing=tables.filter(t=>!found.has(t));
 return {admin,writing,enrollmentOpen,sessionMinutes:30,missing,
 modules:modules.map(([name,renderFlag,publishFlag])=>({name,renderFlag,publishFlag,render:env[renderFlag]==='1',publish:writing&&env[renderFlag]==='1'&&env[publishFlag]==='1'})),
 media:writing&&env.AXI_MEDIA_UPLOAD_ENABLED==='1',analytics:env.AXI_ANALYTICS_ENABLED==='1'};
}

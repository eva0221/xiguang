'use strict'
// The glass still sees its original environment. Only the visible receiver
// uses this falloff. Photon buffers and puzzle probes stay in scene units.
const studio=`
vec3 room(float r){
 return mix(vec3(.014,.029,.047),vec3(.092,.152,.164),exp(-r*.027));
}
vec3 sunlight(float r){
 return vec3(1.68,1.52,1.26)*exp(-r*.16);
}
// Focus levels already have a broad fill outside the lens. Keep the
// spotlight centred on the caustics instead of making the fill a second rim.
vec3 focusLight(float r){
 return sunlight(r)*(.18+.82*exp(-.29*r));
}
// Column of lit haze above the glass, as in the prologue. Work in glass
// coordinates even when the paper is framed independently.
vec3 haze(){
 vec2 xy=(gl_FragCoord.xy-glassView.xy)/glassView.z;
 float c=length(eye[2].xz);
 float z0=(3.25*c-xy.y)/max(.05,eye[2].y);
 float column=exp(-xy.x*xy.x*.16)*(1.-tanh(.46*z0))*.5;
 return vec3(.32,.278,.192)*column*smoothstep(.02,.34,c);
}
`

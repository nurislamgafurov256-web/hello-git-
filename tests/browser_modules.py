"""Evaluate existing browser assertions against native module exports, not globals."""
import re


EXPORTS = {
    '/static/services/catalog.js': ('PRODUCTS', 'RAW'),
    '/static/services/store.js': ('S', 'save'),
    '/static/services/configurator.js': ('configuration', 'configEstimate', 'normalizedOpeningSize'),
    '/static/utils/format.js': ('median',),
    '/static/api/leads.js': ('leadPayload', 'postLead'),
    '/static/components/hero.js': ('stopBanner', 'show'),
    '/static/components/layer.js': ('closeLayer', 'drawer', 'openModal'),
}


def module_evaluate(target, source, arg=None):
    imports = []
    for path, names in EXPORTS.items():
        used = [name for name in names if re.search(r'\b' + name + r'\b', source)]
        if used:
            imports.append(f'const {{{",".join(used)}}} = await import("{path}");')
    if re.match(r'^(?:\([^)]*\)|[\w$]+)\s*=>', source.strip()):
        body = f'return ({source})(...args);'
    elif ';' in source:
        body = source
    else:
        body = f'return ({source});'
    return target.evaluate('async (...args) => {' + ''.join(imports) + body + '}', arg)

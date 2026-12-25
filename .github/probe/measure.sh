#!/bin/bash
export TIMEFORMAT='   %R s'
list() { git "$@" ls-files -z -t -s -c -m | tr '\0' '\n' | cut -c1 | sort | uniq -c | tr '\n' ' '; }
minimal='GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.checkStat GIT_CONFIG_VALUE_0=minimal'
echo 'minimal'; time list -c core.checkStat=minimal
echo 'default'; time list
echo 'minimal again'; time list -c core.checkStat=minimal
for i in 1 2; do echo "check, minimal"; time env $minimal sh ./x.sh check > /dev/null; done
echo "check"; time sh ./x.sh check > /dev/null

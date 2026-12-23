import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { AttackOrRaidActionSelector } from 'app/(game)/(village-slug)/components/send-troops/components/attack-or-raid-action-selector';
import { AttackOrRaidConfirmationContent } from 'app/(game)/(village-slug)/components/send-troops/components/attack-or-raid-confirmation-content';
import { AttackTargetDescription } from 'app/(game)/(village-slug)/components/send-troops/components/attack-target-description';
import { TroopSelectionForm } from 'app/(game)/(village-slug)/components/send-troops/components/troop-selection-form';
import { useAttackOrRaidForm } from 'app/(game)/(village-slug)/components/send-troops/hooks/use-attack-or-raid-form';
import { usePreferences } from 'app/(game)/(village-slug)/hooks/use-preferences';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Dialog, DialogContent } from 'app/components/ui/dialog';

export const AttackOrRaidForm = () => {
  const { t } = useTranslation();
  const { preferences } = usePreferences();
  const navigate = useNavigate();
  const { formData, isConfirmationStepOpen, ...attackOrRaidForm } =
    useAttackOrRaidForm({
      onSuccess: () => {
        if (preferences.isAutomaticNavigationAfterSendUnitsEnabled) {
          navigate('..', { relative: 'path' });
        }
      },
    });
  const {
    attackTarget,
    closeConfirmationStep,
    disabledUnitTiers,
    form,
    onFormSubmit,
  } = attackOrRaidForm;

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Attack or raid')}</Text>
      </SectionContent>
      <SectionContent>
        <TroopSelectionForm
          form={form}
          onSubmit={onFormSubmit}
          units={{
            disabledUnitTiers,
          }}
          target={{
            selector: 'coordinates',
            wrapperClassName: 'flex flex-wrap items-start gap-4',
            extraContent: (
              <>
                <AttackOrRaidActionSelector />
                <AttackTargetDescription
                  attackTarget={attackTarget}
                  className="w-full text-muted-foreground"
                />
              </>
            ),
          }}
          footer={{
            content: <Button type="submit">{t('Confirm')}</Button>,
          }}
        />
        {formData && (
          <Dialog
            open={isConfirmationStepOpen}
            onOpenChange={(open) => !open && closeConfirmationStep()}
          >
            <DialogContent>
              <AttackOrRaidConfirmationContent
                {...attackOrRaidForm}
                formData={formData}
              />
            </DialogContent>
          </Dialog>
        )}
      </SectionContent>
    </Section>
  );
};
